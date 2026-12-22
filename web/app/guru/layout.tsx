import type { ReactNode } from "react";
import { GuruShell } from "@/components/GuruShell";

export default function GuruLayout({ children }: { children: ReactNode }) {
  return <GuruShell>{children}</GuruShell>;
}
