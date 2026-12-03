// worker.js — Cloudflare Worker relay for the TryFlama gateway.
// Streams SSE natively, adds CORS, forwards auth, presents a browser UA upstream.
const UPSTREAM = "https://ai.tryflama.com";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, x-api-key, anthropic-version, anthropic-beta"
};

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }
    const url = new URL(request.url);
    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.set("User-Agent", UA); // gateway CDN rejects non-browser signatures (1010)

    let resp;
    try {
      resp = await fetch(UPSTREAM + url.pathname + url.search, {
        method: request.method,
        headers: headers,
        body: (request.method === "GET" || request.method === "HEAD") ? undefined : request.body,
        redirect: "follow"
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: { message: "relay: " + (e && e.message ? e.message : String(e)) } }), {
        status: 502,
        headers: Object.assign({ "Content-Type": "application/json" }, CORS)
      });
    }

    const out = new Headers(resp.headers);
    for (const k in CORS) out.set(k, CORS[k]);
    out.set("Cache-Control", "no-cache, no-transform");
    return new Response(resp.body, { status: resp.status, headers: out });
  }
};
