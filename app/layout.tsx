import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hành Trình Tri Thức",
  description: "Trò chơi giáo dục vui nhộn dành cho học sinh tiểu học.",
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
