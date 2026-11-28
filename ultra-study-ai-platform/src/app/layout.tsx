import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ultra Study AI – Học thông minh, Thi dễ dàng, Vươn tới ước mơ",
  description: "Nền tảng học tập, thi thử, gia sư AI, mô phỏng 3D, tạo slide và cộng đồng học tập dành cho học sinh THPT Việt Nam.",
  manifest: "/manifest.webmanifest",
  applicationName: "Ultra Study AI",
};

export const viewport: Viewport = { themeColor: "#050818", width: "device-width", initialScale: 1 };

const themeScript = `try{var t=localStorage.getItem('uda-theme')||'dark';document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
