import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai, Noto_Sans_SC } from "next/font/google";
import "./globals.css";

const thai = Noto_Sans_Thai({ subsets: ["thai"], variable: "--font-thai" });
const chinese = Noto_Sans_SC({ subsets: ["latin"], variable: "--font-chinese" });

export const metadata: Metadata = {
  title: "小步 เสี่ยวปู้ — เรียนจีน HSK 3.0",
  description: "เรียนคำศัพท์สะสมระดับ 1–3 แกรมม่า และฝึกสอบ HSK 3.0 สำหรับผู้เรียนชาวไทย",
  applicationName: "小步 HSK3",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
  },
  appleWebApp: { capable: true, title: "小步 HSK3", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f9f7f2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body className={`${thai.variable} ${chinese.variable}`}>{children}</body>
    </html>
  );
}
