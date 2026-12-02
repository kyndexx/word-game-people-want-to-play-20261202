import { loadPackedLedger } from "./ledger-words.js";

export function createLedger() {
  const words = new Set();
  for (const raw of loadPackedLedger().split(/[^A-Za-z]+/)) {
    if (raw.length < 3 || raw.length > 8) continue;
    words.add(raw.toUpperCase());
  }
  return {
    has(word) {
      return words.has(String(word).toUpperCase());
    },
    get size() {
      return words.size;
    },
    words,
  };
}
