const jsonHeaders = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function corsHeaders(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
  return {
    ...jsonHeaders,
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : "",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Vary": "Origin"
  };
}

async function rateLimited(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const minute = Math.floor(Date.now() / 60000);
  const key = new Request(`https://gchat-turn-rate.invalid/${encodeURIComponent(ip)}/${minute}`);
  const cache = caches.default;
  const previous = await cache.match(key);
  const count = previous ? Number(await previous.text()) : 0;
  if (count >= 12) return true;
  await cache.put(key, new Response(String(count + 1), {
    headers: { "Cache-Control": "max-age=70" }
  }));
  return false;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const cors = corsHeaders(origin, env);

    if (request.method === "OPTIONS") {
      if (origin && !cors["Access-Control-Allow-Origin"]) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: cors });
    }
    if (url.pathname !== "/turn-credentials") return new Response("Not Found", { status: 404 });
    if (request.method !== "GET") {
      return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });
    }
    if (origin && !cors["Access-Control-Allow-Origin"]) {
      return Response.json({ error: "Origin not allowed" }, { status: 403, headers: jsonHeaders });
    }
    if (!env.TURN_KEY_ID || !env.TURN_API_TOKEN) {
      return Response.json({ error: "TURN secrets are not configured" }, { status: 503, headers: cors });
    }
    if (await rateLimited(request)) {
      return Response.json({ error: "Too many requests. Try again shortly." }, {
        status: 429, headers: { ...cors, "Retry-After": "60" }
      });
    }
    try {
      const upstream = await fetch(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.TURN_API_TOKEN}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ ttl: 86400 })
        }
      );
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok || !Array.isArray(data.iceServers) || !data.iceServers.length) {
        return Response.json({ error: "Could not generate valid TURN credentials" }, { status: 502, headers: cors });
      }
      return Response.json(data, { status: 200, headers: cors });
    } catch {
      return Response.json({ error: "TURN credential generation failed" }, { status: 502, headers: cors });
    }
  }
};
