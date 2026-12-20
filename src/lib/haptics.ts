"use client";

export type HapticStyle = "light" | "medium" | "selection" | "success" | "error";

const PATTERNS: Record<HapticStyle, number | number[]> = {
  light: 10,
  selection: 8,
  medium: 18,
  success: [12, 40, 18],
  error: [22, 45, 22, 45, 16],
};

/**
 * Triggers gentle tactile feedback on supported devices (Android Chrome, PWAs, Capacitor).
 * Safely no-ops on desktop browsers or devices without Vibration API.
 */
export function triggerHaptic(style: HapticStyle = "light"): void {
  if (typeof window === "undefined") return;
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(PATTERNS[style]);
    }
  } catch {
    // Silently ignore unsupported or blocked vibration calls
  }
}
