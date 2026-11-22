"use client";
import { Toaster } from "sonner";

export function AppToaster() {
  return <Toaster position="bottom-right" closeButton richColors visibleToasts={3}
    duration={4500} gap={12} offset={24} mobileOffset={16}
    toastOptions={{ className: "pc-toast", classNames: { title: "pc-toast-title", description: "pc-toast-description" } }} />;
}
