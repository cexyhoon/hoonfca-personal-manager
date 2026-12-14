const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const login = require("@cexi/hoonfca");

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 8787);
let active = null;

const mime = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml" };

function send(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(data));
}
function localOnly(req, res) {
  const host = String(req.headers.host || "").toLowerCase();
  if (!["127.0.0.1:8787", "localhost:8787", "[::1]:8787", `127.0.0.1:${PORT}`, `localhost:${PORT}`, `[::1]:${PORT}`].includes(host)) {
    send(res, 403, { error: "Local access only." }); return false;
  }
  const origin = req.headers.origin;
  if (origin) {
    try {
      const u = new URL(origin);
      if (!["127.0.0.1", "localhost", "::1"].includes(u.hostname)) throw new Error("origin");
    } catch { send(res, 403, { error: "Cross-origin request blocked." }); return false; }
  }
  return true;
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => { raw += chunk; if (raw.length > 2 * 1024 * 1024) { reject(new Error("Request too large (2 MB max).")); req.destroy(); } });
    req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch { reject(new Error("Invalid JSON.")); } });
    req.on("error", reject);
  });
}
function safeAppState(api) {
  try { return typeof api.getAppState === "function" ? api.getAppState() : null; } catch { return null; }
}
function safeCookies(api) {
  try { return typeof api.getCookies === "function" ? String(api.getCookies() || "") : ""; } catch { return ""; }
}
async function handle(req, res) {
  if (!localOnly(req, res)) return;
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  if (req.method === "GET" && url.pathname === "/api/status") {
    return send(res, 200, { connected: !!active, userID: active?.userID || null, cookieAvailable: !!active?.cookies });
  }
  if (req.method === "POST" && url.pathname === "/api/import") {
    if (active) return send(res, 409, { error: "A session is already loaded. Clear it before importing another." });
    try {
      const body = await readBody(req);
      let credentials;
      if (body.type === "appstate") {
        let appState = body.value;
        if (typeof appState === "string") appState = JSON.parse(appState);
        if (!Array.isArray(appState) || !appState.length) return send(res, 400, { error: "FBState must be a non-empty JSON array." });
        credentials = { appState };
      } else if (body.type === "cookie") {
        const Cookie = String(body.value || "").trim();
        if (!Cookie || !/(^|;\\s*)c_user=/.test(Cookie) || !/(^|;\\s*)xs=/.test(Cookie)) return send(res, 400, { error: "Cookie Header-এ c_user এবং xs থাকা প্রয়োজন।" });
        credentials = { Cookie };
      } else return send(res, 400, { error: "Unknown import type." });

      const ctx = await login(credentials, { listenEvents: false, online: false, autoReconnect: false, logLevel: "silent" });
      const api = ctx.api;
      const userID = String((typeof api.getCurrentUserID === "function" && api.getCurrentUserID()) || ctx.fbid || "");
      if (!userID) return send(res, 422, { error: "Login completed but user ID could not be verified." });
      active = { api, userID, cookies: safeCookies(api) };
      return send(res, 200, { ok: true, userID, cookieAvailable: !!active.cookies, appStateAvailable: Array.isArray(safeAppState(api)) });
    } catch (error) {
      return send(res, 422, { error: error.message || "Session validation failed." });
    }
  }
  if (req.method === "GET" && url.pathname === "/api/export") {
    if (!active) return send(res, 404, { error: "No active session." });
    const kind = url.searchParams.get("type");
    if (kind === "cookie") return send(res, 200, { type: "cookie", value: safeCookies(active.api) });
    if (kind === "appstate") {
      const appState = safeAppState(active.api);
      if (!Array.isArray(appState)) return send(res, 501, { error: "This HoonFCA build does not expose getAppState()." });
      return send(res, 200, { type: "appstate", value: appState });
    }
    return send(res, 400, { error: "Unknown export type." });
  }
  if (req.method === "POST" && url.pathname === "/api/clear") {
    active = null;
    return send(res, 200, { ok: true });
  }
  if (req.method === "GET" && url.pathname === "/") {
    const file = path.join(__dirname, "public", "index.html");
    res.writeHead(200, { "Content-Type": mime[".html"], "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    return fs.createReadStream(file).pipe(res);
  }
  if (req.method === "GET" && url.pathname.startsWith("/")) {
    const name = url.pathname.slice(1);
    if (!["app.js", "style.css"].includes(name)) return send(res, 404, { error: "Not found." });
    const file = path.join(__dirname, "public", name);
    res.writeHead(200, { "Content-Type": mime[path.extname(file)], "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    return fs.createReadStream(file).pipe(res);
  }
  return send(res, 404, { error: "Not found." });
}
http.createServer((req, res) => { handle(req, res).catch(err => send(res, 500, { error: err.message || "Server error." })); })
  .listen(PORT, HOST, () => console.log(`HoonFCA Personal Manager: http://${HOST}:${PORT}`));
