/* KEVÃO · ponte para o servidor de dados.
   Tudo que chega em /sb/... é repassado ao Supabase. Assim os aparelhos só
   precisam alcançar o endereço do site (funciona mesmo em internet que bloqueia o Supabase).
   O resto (telas, fotos, vídeos) continua servido direto pelos arquivos estáticos. */
const ALVO = "https://rahgwjqdghchkkpydjrh.supabase.co";

/* Endereço privado: as telas só abrem com este prefixo (o endereço antigo mostra "Sistema encerrado").
   Fotos, ícones e vídeos continuam servidos normalmente. */
const PREFIXO = "/kevaa-q7m4";

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/sb" || url.pathname.startsWith("/sb/")) return ponte(req, url);
    if (url.pathname === PREFIXO) return Response.redirect(url.origin + PREFIXO + "/" + url.search, 302);
    if (url.pathname.startsWith(PREFIXO + "/")) {
      const u = new URL(req.url);
      u.pathname = url.pathname.slice(PREFIXO.length) || "/";
      const r = await env.ASSETS.fetch(new Request(u, req));
      if (r.status >= 300 && r.status < 400) { // ex.: /pedido.html -> /pedido: mantém o prefixo
        const loc = r.headers.get("location") || "";
        if (loc.startsWith("/")) return Response.redirect(url.origin + PREFIXO + loc, r.status);
      }
      return r;
    }
    const ultimo = url.pathname.split("/").pop();
    const ehTela = url.pathname === "/" || !ultimo.includes(".") || ultimo.endsWith(".html");
    if (ehTela) return encerrado();
    return env.ASSETS.fetch(req);
  },
};

function encerrado() {
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sistema encerrado</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#1c1714;color:#efe6da;font-family:-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif;text-align:center;padding:24px}h1{font-size:22px;margin:0 0 8px}p{opacity:.7;margin:0}</style></head>
<body><div><h1>Sistema encerrado</h1><p>Este endereço não está mais em uso.</p></div></body></html>`;
  return new Response(html, { status: 410, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

async function ponte(req, url) {
  const destino = ALVO + url.pathname.slice(3) + url.search;
  const h = new Headers(req.headers);
  ["host", "cf-connecting-ip", "cf-ipcountry", "cf-ray", "cf-visitor", "x-forwarded-proto", "x-real-ip"].forEach((k) => h.delete(k));
  const ws = (req.headers.get("upgrade") || "").toLowerCase() === "websocket";
  try {
    const init = { method: req.method, headers: h, redirect: "manual" };
    if (!["GET", "HEAD"].includes(req.method)) init.body = req.body;
    const r = await fetch(destino, init);
    if (ws) return r; // conexão em tempo real: devolve o próprio túnel
    const out = new Response(r.body, r);
    out.headers.set("x-kv-ponte", "ok");
    return out;
  } catch (e) {
    return new Response(JSON.stringify({ message: "PONTE_FALHOU", detalhe: String(e && e.message || e) }), {
      status: 502,
      headers: { "content-type": "application/json", "x-kv-ponte": "erro", "cache-control": "no-store" },
    });
  }
}
