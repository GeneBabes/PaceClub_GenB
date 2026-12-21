import type { ReactNode } from "react";

export default function SectionTemplate({ children }: { children: ReactNode }) {
  return <div className="section-entry">{children}</div>;
}
