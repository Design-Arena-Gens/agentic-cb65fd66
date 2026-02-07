import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Agentic Book Assistant",
  description: "Upload books and ask anything with instant answers."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
