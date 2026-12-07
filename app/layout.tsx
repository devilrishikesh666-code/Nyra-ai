import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NYRA — Your AI Companion",
  description: "A cinematic AI assistant experience."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
