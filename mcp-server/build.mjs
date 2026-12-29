// Turns output/<book>/*.md into small files the server can read. Only text is read, never the PDFs.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { normalize } from "./src/normalize.js";

const here = dirname(fileURLToPath(import.meta.url));
const output = join(here, "..", "output");
const dist = join(here, "dist");
const genres = JSON.parse(readFileSync(join(here, "genres.json"), "utf8"));
export const CHUNK = 50;

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
const catalog = [];

for (const dir of readdirSync(output, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const name of readdirSync(join(output, dir.name)).filter((f) => f.endsWith(".md")).sort()) {
    const raw = readFileSync(join(output, dir.name, name), "utf8").replace(/\r\n/g, "\n");
    const front = raw.match(/^---\n([\s\S]*?)\n---\n/);
    const meta = Object.fromEntries((front?.[1] ?? "").split("\n").filter((l) => l.includes(":"))
      .map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim().replace(/^"(.*)"$/, "$1")]));
    const pages = raw.slice(front?.[0].length ?? 0).split(/^(?=## \[ص )/m).flatMap((block) => {
      const h = block.match(/^## \[ص (\d+)\](.*)\n/);
      return h ? [{ page: Number(h[1]), note: h[2].trim(), text: block.slice(h[0].length).trim() }] : [];
    });
    const genre = meta.genre || "";
    if (!genres.includes(genre)) console.warn(`WARNING: ${dir.name}/${name} has no recognised genre`);
    const id = catalog.length;
    for (let i = 0; i < pages.length; i += CHUNK)
      writeFileSync(join(dist, `${id}-${i / CHUNK}.json`), JSON.stringify(pages.slice(i, i + CHUNK)));
    // One normalized line per page. The start of the next page is appended after a tab,
    // so a phrase that runs across a page break is still found.
    const norm = pages.map((p) => normalize(p.text));
    writeFileSync(join(dist, `${id}.txt`),
      pages.map((p, i) => `${p.page}\t${norm[i]}\t${(norm[i + 1] ?? "").slice(0, 200)}`).join("\n"));
    catalog.push({
      id, title: meta.title || dir.name, author: meta.author || "", volume: Number(meta.volume) || 1,
      genre: genre || "غير مصنف", total_pages: Number(meta.total_pages) || null,
      pages_done: pages.length, proofread: meta.proofread === "true",
      page_numbers: pages.map((p) => p.page),
    });
  }
}
writeFileSync(join(dist, "catalog.json"), JSON.stringify(catalog));
console.log(`Built ${catalog.length} volume(s), ${catalog.reduce((n, v) => n + v.pages_done, 0)} pages`);
