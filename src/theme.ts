import tokens from "../design/dist/tokens.surf.json";
import type { ThemeId } from "./types";

export const surf = tokens;
export type SurfTheme = (typeof tokens)["light"];

const STORAGE_KEY = "surfs-up-theme";

/** The theme in force: an explicit choice if there is one, otherwise the device setting. */
export function currentTheme(): ThemeId {
  const forced = document.documentElement.dataset.theme;
  if (forced === "light" || forced === "dark") return forced;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function restoreTheme(): void {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
  } catch {
    // Compatibility: storage is unavailable in some private windows; the device setting applies.
  }
}

export function setTheme(theme: ThemeId): void {
  document.documentElement.dataset.theme = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Compatibility: see restoreTheme.
  }
}

/** A hex colour as an rgba() string with the given alpha. */
export function withAlpha(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`; // cw-allow-color: formats a token, holds no literal colour
}
