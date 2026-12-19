import type { Metadata } from "next";
import "./globals.css";
import PresenceTracker from "@/components/PresenceTracker";

export const metadata: Metadata = {
  title: "Thế giới thiết bị",
  description: "Mua sắm thiết bị gia đình đơn giản",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>
        <PresenceTracker />
        {children}
      </body>
    </html>
  );
}
