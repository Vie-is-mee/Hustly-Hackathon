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
  title: "hustly space · Rubric Loop — AI tìm dẫn chứng, BGK giữ phán quyết",
  description:
    "Nâng cấp lõi hậu-đăng-ký cho hustlyspace.com: Kiểm tra bản nháp riêng tư theo Rubric cho sinh viên và Bàn làm việc Dẫn chứng Trung lập & Phản hồi có căn cứ cho BGK.",
};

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
      <body className="flex min-h-screen flex-col">
        <WorkspaceProvider>
          <TopNav />
          <main className="flex-1">{children}</main>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
