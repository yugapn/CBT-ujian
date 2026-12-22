import type { Metadata } from "next";
import { LoginView } from "@/components/LoginView";

export const metadata: Metadata = {
  title: "SaksiUjian — Masuk",
};

export default function LoginPage() {
  return <LoginView />;
}
