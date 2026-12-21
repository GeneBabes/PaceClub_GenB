"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

const Mode = createContext<{
  choice: boolean | null;
  choose: (sample: boolean) => void;
} | null>(null);

export function SampleModeProvider({ children }: { children: ReactNode }) {
  const [choice, choose] = useState<boolean | null>(null);
  return <Mode.Provider value={{ choice, choose }}>{children}</Mode.Provider>;
}

export function useSampleMode(empty: boolean) {
  const mode = useContext(Mode);
  const sample = mode ? (mode.choice ?? empty) : false;
  return { sample, toggle: mode ? () => mode.choose(!sample) : undefined };
}

export function SampleNotice() {
  return (
    <p className="soft-note" role="status">
      <strong>Sample data</strong> | 1 cycling activity | 167 km | 6.7 hours (6 h 42 min)
    </p>
  );
}
