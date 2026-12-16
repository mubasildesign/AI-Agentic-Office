"use client";

import { useEffect } from "react";
import { applyTheme, themeChoice } from "@/lib/theme";

export function ThemeSync() {
  useEffect(() => {
    applyTheme();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => { if (themeChoice() === "system") applyTheme("system"); };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return null;
}
