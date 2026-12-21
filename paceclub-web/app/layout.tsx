import "@fontsource-variable/dm-sans";
import "./tailwind.css";
import "./full.css";
import type { Metadata } from "next";
import "./globals.css";
import "./premium.css";
import "./glass.css";
import { AppToaster } from "./components/toaster";

export const metadata: Metadata = {
  title: { default: "PaceClub · Your pace, your community", template: "%s · PaceClub" },
  description: "Find your pace, choose your clan, and join your community.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}<AppToaster /></body>
    </html>
  );
}
