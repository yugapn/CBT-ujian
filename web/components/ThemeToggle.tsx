"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

const THEME_STORAGE_KEY = "saksiujian_theme";
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      document.documentElement.setAttribute(
        "data-theme",
        e.newValue === "dark" ? "dark" : "light",
      );
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  return document.documentElement.getAttribute("data-theme") === "dark"
    ? "dark"
    : "light";
}

function getServerSnapshot(): "light" | "dark" {
  return "light";
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isDark = theme === "dark";

  const toggle = () => {
    const next = isDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Abaikan jika localStorage dibatasi browser.
    }
    listeners.forEach((cb) => cb());
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label="Ganti mode terang atau gelap"
        title={isDark ? "Ubah ke mode terang" : "Ubah ke mode gelap"}
        className="icon-circle"
      >
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Ganti mode terang atau gelap"
      className="inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold cursor-pointer transition-colors"
      style={{
        backgroundColor: "var(--bg-card)",
        borderColor: "var(--border-input)",
        color: "var(--text-primary)",
      }}
    >
      {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
      <span>{isDark ? "Terang" : "Gelap"}</span>
    </button>
  );
}
