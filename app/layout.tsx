import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hungry Timer",
  description: "食べたい気持ち vs 今日の自分",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
