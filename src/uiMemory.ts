const KEY = "mtft.ui.session";
export const COLUMN_WIDTH_MIN = 200;
const COLUMN_WIDTH_MAX = 720;
const UTILITY_WIDTH_MAX = 1400;
const DEFAULT_SIDE_WIDTH = 240;
const DEFAULT_UTILITY_WIDTH = 320;
export type UiMemory = { sideWidth: number; utilityWidth: number };
export function columnWidthCeiling(windowWidth: number): number {
  if (!Number.isFinite(windowWidth)) return COLUMN_WIDTH_MAX;
  return Math.min(COLUMN_WIDTH_MAX, Math.max(COLUMN_WIDTH_MIN, Math.floor(windowWidth / 2)));
}
export function utilityWidthCeiling(windowWidth: number): number {
  if (!Number.isFinite(windowWidth)) return UTILITY_WIDTH_MAX;
  return Math.min(UTILITY_WIDTH_MAX, Math.max(COLUMN_WIDTH_MIN, Math.floor(windowWidth) - 320));
}
function clampWidth(value: unknown, fallback: number, max: number): number {
  const n = typeof value === "number" ? value : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(COLUMN_WIDTH_MIN, Math.round(n))) : fallback;
}
export function clampColumnWidth(value: unknown, fallback = DEFAULT_SIDE_WIDTH): number {
  return clampWidth(value, fallback, COLUMN_WIDTH_MAX);
}
export function clampUtilityWidth(value: unknown, fallback = DEFAULT_UTILITY_WIDTH): number {
  return clampWidth(value, fallback, UTILITY_WIDTH_MAX);
}
export function readUiMemory(): UiMemory {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    return {
      sideWidth: clampColumnWidth(raw?.sideWidth, DEFAULT_SIDE_WIDTH),
      utilityWidth: clampUtilityWidth(raw?.utilityWidth, DEFAULT_UTILITY_WIDTH),
    };
  } catch {
    return { sideWidth: DEFAULT_SIDE_WIDTH, utilityWidth: DEFAULT_UTILITY_WIDTH };
  }
}
export function writeUiMemory(memory: UiMemory): void {
  try { window.localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* storage may be unavailable */ }
}
