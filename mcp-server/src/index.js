// Read-only MCP server (Streamable HTTP, stateless) over the typed texts.
import { normalize, normalizeWithMap } from "./normalize.js";

const CHUNK = 50;            // keep equal to build.mjs
const MAX_READ = 10;

const str = (description) => ({ type: "string", description });
const int = (description) => ({ type: "integer", description });
const TOOLS = [
  { name: "list_genres", description: "Genres (Shamela categories) that have typed texts, with volume counts.",
    inputSchema: { type: "object", properties: {} } },
  { name: "list_books", description: "Typed books and volumes, with how many pages are typed so far.",
    inputSchema: { type: "object", properties: { genre: str("Arabic genre name from list_genres") } } },
  { name: "search_texts", description: "Search the typed Arabic texts. Ignores tashkeel and hamza differences. Returns pages containing the exact phrase first, then pages containing all its words.",
    inputSchema: { type: "object", required: ["query"], properties: {
      query: str("Short Arabic phrase"), genre: str("Limit to a genre"), book: str("Limit to books whose title contains this"),
      limit: int("Maximum results, default 10, up to 25") } } },
  { name: "read_pages", description: `Read up to ${MAX_READ} pages of one volume. Page numbers are the ones search_texts returns.`,
    inputSchema: { type: "object", required: ["book", "from"], properties: {
      book: str("Book title or part of it"), volume: int("Volume, default 1"), from: int("First page"), to: int("Last page") } } },
].map((t) => ({ ...t, annotations: { readOnlyHint: true } }));

async function asset(env, path) {
  const res = await env.ASSETS.fetch(new URL(path, "https://assets.local/"));
  if (!res.ok) throw new Error(`Missing data file ${path}`);
  return res;
}
const catalogOf = async (env) => (await asset(env, "/catalog.json")).json();
const filter = (cat, { genre, book }) => cat.filter((v) =>
  (!genre || v.genre === genre.trim()) && (!book || normalize(v.title).includes(normalize(book))));
const label = (v) => ({ title: v.title, volume: v.volume, genre: v.genre, proofread: v.proofread });

function snippet(text, query) {
  const { text: norm, map } = normalizeWithMap(text);
  let at = norm.indexOf(query);
  if (at < 0) at = Math.max(0, norm.indexOf(query.split(" ")[0]));
  const start = map[Math.max(0, at - 150)] ?? 0;
  const end = map[Math.min(map.length - 1, at + query.length + 200)] ?? text.length;
  return text.slice(start, end + 1);
}

async function search(env, args) {
  const query = normalize(String(args.query ?? ""));
  if (query.length < 2) throw new Error("query is too short");
  const words = query.split(" ");
  const limit = Math.min(Math.max(args.limit || 10, 1), 25);
  const exact = [], loose = [];
  for (const v of filter(await catalogOf(env), args)) {
    const lines = (await (await asset(env, `/${v.id}.txt`)).text()).split("\n");
    lines.forEach((line, index) => {
      const [page, own = "", next = ""] = line.split("\t");
      const at = `${own} ${next}`.indexOf(query);
      if (at >= 0 && at < own.length) exact.push({ v, index, page: Number(page), match: "phrase" });
      else if (words.length > 1 && words.every((w) => own.includes(w))) loose.push({ v, index, page: Number(page), match: "all words" });
    });
  }
  const chunks = new Map();
  const results = [];
  for (const hit of [...exact, ...loose].slice(0, limit)) {
    const path = `/${hit.v.id}-${Math.floor(hit.index / CHUNK)}.json`;
    if (!chunks.has(path)) chunks.set(path, await (await asset(env, path)).json());
    results.push({ ...label(hit.v), page: hit.page, match: hit.match, snippet: snippet(chunks.get(path)[hit.index % CHUNK].text, query) });
  }
  return { total_matching_pages: exact.length + loose.length, results };
}

async function readPages(env, args) {
  const matches = filter(await catalogOf(env), { book: String(args.book ?? "") }).filter((v) => v.volume === (args.volume || 1));
  if (matches.length !== 1) throw new Error(matches.length ? `Several books match: ${matches.map((v) => v.title).join("، ")}` : "No such book or volume; see list_books");
  const v = matches[0];
  const from = args.from, to = Math.min(args.to || from, from + MAX_READ - 1);
  const pages = [], chunks = new Map();
  for (const [index, n] of v.page_numbers.entries()) {
    if (n < from || n > to) continue;
    const c = Math.floor(index / CHUNK);
    if (!chunks.has(c)) chunks.set(c, await (await asset(env, `/${v.id}-${c}.json`)).json());
    pages.push(chunks.get(c)[index % CHUNK]);
  }
  if (!pages.length) throw new Error(`No typed pages in that range (${v.pages_done} pages typed)`);
  return { ...label(v), author: v.author, pages };
}

async function callTool(env, name, args) {
  if (name === "search_texts") return search(env, args);
  if (name === "read_pages") return readPages(env, args);
  const cat = await catalogOf(env);
  if (name === "list_books") return filter(cat, { genre: args.genre }).map(({ id, page_numbers, ...v }) => v);
  if (name === "list_genres") {
    const count = {};
    for (const v of cat) count[v.genre] = (count[v.genre] || 0) + 1;
    return Object.entries(count).map(([genre, volumes]) => ({ genre, volumes }));
  }
  throw new Error(`Unknown tool ${name}`);
}

async function handle(env, msg) {
  const { id, method, params = {} } = msg;
  const reply = (result) => ({ jsonrpc: "2.0", id, result });
  if (method === "initialize")
    return reply({ protocolVersion: params.protocolVersion || "2025-06-18", capabilities: { tools: {} },
      serverInfo: { name: "maktabah-madinah", version: "1.0.0" },
      instructions: "Typed Arabic texts. Cite book, volume and page. Texts marked proofread: false should be checked against the scan before quoting." });
  if (method === "ping") return reply({});
  if (method === "tools/list") return reply({ tools: TOOLS });
  if (method === "tools/call") {
    try {
      const out = await callTool(env, params.name, params.arguments || {});
      return reply({ content: [{ type: "text", text: JSON.stringify(out) }] });
    } catch (e) {
      return reply({ content: [{ type: "text", text: e.message }], isError: true });
    }
  }
  return { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } };
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/mcp") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
    let msg;
    try { msg = await request.json(); } catch { return new Response("Bad JSON", { status: 400 }); }
    if (msg?.id === undefined) return new Response(null, { status: 202 });
    return Response.json(await handle(env, msg));
  },
};
