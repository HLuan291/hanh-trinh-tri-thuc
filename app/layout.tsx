import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ô chữ bí mật",
  description: "Trò chơi ô chữ tương tác dành cho lớp học.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
