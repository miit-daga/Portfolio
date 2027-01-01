import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** 0 till `from`, 1 from `to` on, eased at both ends. */
export function smooth(from: number, to: number, v: number) {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** A date as YYYY-MM-DD, in UTC: what the day's things are kept under. */
export const dayKey = (d: Date | number = Date.now()) => new Date(d).toISOString().slice(0, 10)

/** "a", "a and b", "a, b and c". */
export const listSaid = (names: string[]) => new Intl.ListFormat("en-GB").format(names)

/** A country's name in English from its two letters; the letters, where the browser can't say. */
export const regionName = (cc: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(cc) ?? cc
  } catch {
    return cc
  }
}

/** The words as a pattern that finds just them. */
export const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
