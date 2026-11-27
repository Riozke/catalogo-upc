import type { Metadata } from "next";
import "./globals.css";
import { SessionHeader } from "../components/session-header";

export const metadata: Metadata = {
  title: "UPC Product Catalog",
  description: "UPC product catalog management",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <SessionHeader />
        {children}
      </body>
    </html>
  );
}
