// Arabic search normalization, shared by the build step and the server.
const DROP = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640*]/;
const MAP = { "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ئ": "ي", "ؤ": "و", "ة": "ه" };

// Returns the normalized text and, for each of its characters, the index in the original.
export function normalizeWithMap(s) {
  let out = "";
  const map = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "[" && s[i + 1] === "^") {          // footnote marker
      const end = s.indexOf("]", i);
      if (end > 0) { i = s[end + 1] === ":" ? end + 1 : end; continue; }
    }
    let c = s[i];
    if (DROP.test(c)) continue;
    c = MAP[c] || c.toLowerCase();
    if (!/[\p{L}\p{N}]/u.test(c)) c = " ";
    if (c === " " && (out === "" || out.endsWith(" "))) continue;
    out += c;
    map.push(i);
  }
  return { text: out, map };
}
export const normalize = (s) => normalizeWithMap(s).text.trim();
