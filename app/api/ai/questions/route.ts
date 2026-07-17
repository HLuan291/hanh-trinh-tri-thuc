import { NextResponse } from "next/server";

const clean = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/Đ/gi, "D").toUpperCase().replace(/[^A-Z]/g, "");
const model = "gemini-flash-lite-latest";
const gradeProfiles: Record<number, string> = {
  1: "Lớp 1: câu cực ngắn, từ quen thuộc. Toán chỉ số đến 100, cộng trừ không nhớ cơ bản, so sánh, hình vuông/tròn/tam giác. Tiếng Việt: chữ cái, vần đơn giản, từ chỉ người-vật-hoạt động. Không dùng nhân chia, phân số, ngữ pháp trừu tượng.",
  2: "Lớp 2: câu ngắn, một ý. Toán: số đến 1000, cộng trừ, bảng nhân chia 2 và 5, độ dài-khối lượng-thời gian-tiền, hình phẳng đơn giản. Tiếng Việt: từ chỉ sự vật/hoạt động/đặc điểm, câu Ai là gì/Ai làm gì/Ai thế nào, dấu câu, đọc hiểu ngắn. Không hỏi phân số, số thập phân, phần trăm hay thuật ngữ hàn lâm.",
  3: "Lớp 3: Toán số đến 100000, bốn phép tính, bảng nhân chia, chu vi-diện tích chữ nhật/vuông, thời gian và tiền. Tiếng Việt: từ loại cơ bản, so sánh, nhân hóa đơn giản, câu kể/câu hỏi, chính tả và đọc hiểu. Không dùng số thập phân, phần trăm hoặc ngữ pháp THCS.",
  4: "Lớp 4: Toán số tự nhiên lớn, phân số cơ bản, trung bình cộng, biểu thức, diện tích và đơn vị đo. Tiếng Việt: danh từ-động từ-tính từ, chủ ngữ-vị ngữ, câu hỏi/cảm/khiến, từ ghép-từ láy, đọc hiểu. Tránh kiến thức lớp 5 trở lên.",
  5: "Lớp 5: Toán phân số, số thập phân, tỉ số phần trăm, vận tốc, diện tích-thể tích. Tiếng Việt: từ đồng nghĩa-trái nghĩa-đồng âm, đại từ/quan hệ từ, câu ghép, liên kết câu và đọc hiểu. Không dùng kiến thức THCS.",
};

function detectGrade(prompt: string) {
  const match = prompt.match(/(?:lớp|lop|khối|khoi)\s*([1-5])/i);
  return match ? Number(match[1]) : 3;
}

async function gemini(key: string, text: string, schema: object, temperature = 0.25) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature } }),
  });
  if (!response.ok) throw new Error((await response.text()).slice(0, 300));
  const data = await response.json();
  return JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text || "{}");
}

export async function POST(req: Request) {
  const { prompt, topic } = await req.json();
  const grade = detectGrade(String(prompt));
  const profile = gradeProfiles[grade];
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "Chưa cấu hình GEMINI_API_KEY" }, { status: 503 });
  const answerSchema = { type: "OBJECT", properties: { title: { type: "STRING" }, keyword: { type: "STRING" }, items: { type: "ARRAY", items: { type: "OBJECT", properties: { answer: { type: "STRING" }, meaning: { type: "STRING" } }, required: ["answer", "meaning"] } } }, required: ["title", "keyword", "items"] };
  const questionSchema = { type: "OBJECT", properties: { questions: { type: "ARRAY", items: { type: "OBJECT", properties: { clue: { type: "STRING" }, answer: { type: "STRING" } }, required: ["clue", "answer"] } } }, required: ["questions"] };
  try {
    let pack: { title: string; keyword: string; items: Array<{ answer: string; meaning: string }> } | null = null;
    let feedback = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      pack = await gemini(key, `Bạn là giáo viên tiểu học Việt Nam, chỉ dùng kiến thức đúng chương trình LỚP ${grade}. KHUNG BẮT BUỘC: ${profile} Chỉ chọn ĐÁP ÁN THẬT cho ô chữ. Chủ đề ${topic}. Yêu cầu: ${prompt}. Nếu yêu cầu chứa kiến thức vượt lớp, phải hạ xuống kiến thức trong khung, chỉ giữ keyword nếu giáo viên chỉ định. Keyword không dấu, không khoảng trắng. Mỗi ký tự keyword ứng với đúng một đáp án; đáp án ở vị trí i phải là từ/cụm từ tiếng Việt chuẩn, đúng kiến thức lớp ${grade} và bắt đầu bằng ký tự i. meaning giải thích chính xác nghĩa/kiến thức của đáp án. Tuyệt đối không ghép thêm chữ, không bịa từ như ANSOHOC, SOMUOII, OAN, PHUONG. ${feedback}`, answerSchema, 0.15);
      const keyword = clean(pack.keyword || "");
      const items = Array.isArray(pack.items) ? pack.items : [];
      const errors = keyword.split("").map((letter, i) => clean(items[i]?.answer || "").startsWith(letter) ? "" : `vị trí ${i + 1} phải bắt đầu bằng ${letter}`).filter(Boolean);
      if (keyword && items.length === keyword.length && errors.length === 0) { pack.keyword = keyword; pack.items = items.map(x => ({ ...x, answer: clean(x.answer) })); break; }
      feedback = `Lần trước sai: cần ${keyword.length} đáp án nhưng có ${items.length}; ${errors.join("; ")}. Hãy làm lại toàn bộ.`;
      pack = null;
    }
    if (!pack) throw new Error("Gemini chưa tìm được bộ đáp án hợp lệ. Hãy đổi keyword hoặc chủ đề.");
    const locked = pack.items.map(x => ({ answer: x.answer, meaning: x.meaning }));
    const result = await gemini(key, `Bạn là giáo viên lớp ${grade}. KHUNG CHƯƠNG TRÌNH: ${profile} Viết một câu hỏi/gợi ý ngắn, chỉ một ý, từ ngữ phù hợp học sinh lớp ${grade} cho TỪNG đáp án đã khóa: ${JSON.stringify(locked)}. Không được thay đổi, thêm bớt hay sửa đáp án. Câu hỏi phải dẫn chính xác và duy nhất đến đáp án, đúng chủ đề ${topic}. Không dùng kiến thức vượt lớp. Trả đúng thứ tự.`, questionSchema, 0.1);
    const questions = pack.items.map((item, i) => ({ clue: String(result.questions?.[i]?.clue || item.meaning), answer: item.answer }));
    return NextResponse.json({ title: pack.title, keyword: pack.keyword, questions, grade });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "AI xử lý thất bại" }, { status: 502 });
  }
}
