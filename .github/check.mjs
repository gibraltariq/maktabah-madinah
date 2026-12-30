// Checks every typed file follows the format in INSTRUCTIONS.md.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const genres = JSON.parse(readFileSync("mcp-server/genres.json", "utf8"));
let bad = 0;
for (const dir of readdirSync("output", { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const name of readdirSync(join("output", dir.name)).filter((f) => f.endsWith(".md"))) {
    const file = join("output", dir.name, name);
    const fail = (why) => { bad++; console.log(`${file}: ${why}`); };
    const raw = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    const front = raw.match(/^---\n([\s\S]*?)\n---\n/)?.[1];
    if (!front) { fail("no front matter"); continue; }
    const get = (k) => front.match(new RegExp(`^${k}: *(.+)$`, "m"))?.[1].trim();
    for (const k of ["title", "author", "volume", "genre", "total_pages", "pages_done", "proofread", "source_pdf"])
      if (!get(k) && !(k === "volume" && name === `${dir.name}.md`)) fail(`missing ${k}`);
    if (get("genre") && !genres.includes(get("genre"))) fail("unknown genre");
    const pages = [...raw.matchAll(/^## \[ص (\d+)\]/gm)].map((m) => Number(m[1]));
    const done = Number(get("pages_done")?.split("-").pop());
    if (pages.length !== done || pages.some((p, i) => p !== i + 1)) fail("page headings do not match pages_done");
    const defs = [...raw.matchAll(/^\[\^(\d+)\]:/gm)].map((m) => m[1]);
    const refs = new Set([...raw.matchAll(/(?<!^)\[\^(\d+)\]/gm)].map((m) => m[1]));
    if (new Set(defs).size !== defs.length) fail("repeated footnote number");
    for (const n of refs) if (!defs.includes(n)) fail(`footnote ${n} has no definition`);
    for (const n of defs) if (!refs.has(n)) fail(`footnote ${n} is never referenced`);
  }
}
console.log(bad ? `${bad} problem(s)` : "All files pass");
process.exit(bad ? 1 : 0);
