import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "茗萃茶飲點餐系統 - 快速客製化點餐",
  description: "期末專案發表：使用 Next.js & Tailwind CSS 打造的精美飲料點餐系統與商家後台。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-TW"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
