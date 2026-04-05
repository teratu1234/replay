import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Replay — 다시 한번, 그 사람과",
  description: "카카오톡 대화 기록으로 다시 대화하는 서비스",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
