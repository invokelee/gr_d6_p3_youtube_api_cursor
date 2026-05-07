import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Nav } from "@/components/Nav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Diamond Insight AI Platform",
  description:
    "스포츠 트렌드 분석, YouTube 기반 RAG 실습, AI 에이전트 데모, 실시간 팬 반응분석을 위한 AI 뉴스 분석 플랫폼",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-zinc-950 antialiased text-zinc-100`}
      >
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  );
}
