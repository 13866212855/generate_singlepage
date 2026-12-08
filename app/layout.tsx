import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: '课点工坊 · 知识点单页教学演示生成器',
  description:
    '单页即学、离线可传、定制可动手。输入一个知识点，生成可投影、可交互、可发给学生的独立 HTML 微型教学实验室。',
  openGraph: {
    title: '课点工坊 · 知识点单页教学演示生成器',
    description:
      '面向中小学、中职与高中教师的互动教学演示生成器，一键生成单文件 HTML 微型教学实验室。',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '课点工坊 · 知识点单页教学演示生成器',
    description:
      '面向中小学、中职与高中教师的互动教学演示生成器，一键生成单文件 HTML 微型教学实验室。',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className={`${plusJakarta.variable} ${ibmPlexMono.variable}`}>
      <body className="min-h-screen bg-[#f8fafc] text-slate-900 selection:bg-blue-100 selection:text-blue-900" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
