import type { Metadata } from "next";
import { Be_Vietnam_Pro, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { WorkspaceProvider } from "@/components/WorkspaceProvider";
import { TopNav } from "@/components/TopNav";

const beVietnam = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: {
    default: "hustly space · Rubric Loop — AI tìm dẫn chứng, BGK giữ phán quyết",
    template: "%s · hustly space Rubric Loop",
  },
  description:
    "Nâng cấp lõi hậu-đăng-ký cho hustlyspace.com: Kiểm tra bản nháp riêng tư theo Rubric cho sinh viên và Bàn làm việc Dẫn chứng Trung lập & Phản hồi có căn cứ cho BGK.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('hrl_theme_v1');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      data-theme="dark"
      suppressHydrationWarning
      className={`${beVietnam.variable} ${plusJakarta.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:shadow-lg"
          style={{
            backgroundColor: "var(--h-cta-bg)",
            color: "var(--h-cta-ink)",
          }}
        >
          Bỏ qua tới nội dung chính
        </a>
        <WorkspaceProvider>
          <TopNav />
          <main id="main-content" className="flex-1" tabIndex={-1}>
            {children}
          </main>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
