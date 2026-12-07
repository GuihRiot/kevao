/* KEVÃO · ponte para o servidor de dados.
   Tudo que chega em /sb/... é repassado ao Supabase. Assim os aparelhos só
   precisam alcançar o endereço do site (funciona mesmo em internet que bloqueia o Supabase).
   O resto (telas, fotos, vídeos) continua servido direto pelos arquivos estáticos. */
const ALVO = "https://rahgwjqdghchkkpydjrh.supabase.co";

/* Endereço antigo de demonstração: volta para a raiz. */
const PREFIXO = "/kevaa-q7m4";

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/sb" || url.pathname.startsWith("/sb/")) return ponte(req, url);
    if (url.pathname === PREFIXO || url.pathname.startsWith(PREFIXO + "/")) {
      return Response.redirect(url.origin + (url.pathname.slice(PREFIXO.length) || "/") + url.search, 302);
    }
    // Painel do motoqueiro e pedido por delivery desativados (07/12/2026)
    const p = url.pathname.replace(/\.html$/, "").replace(/\/$/, "");
    if (p === "/motoboy") return desativado("Painel do motoqueiro desativado", "Este painel não está mais em uso.");
    if (p === "/pedido" && !url.searchParams.has("balcao") && !url.searchParams.has("mesa"))
      return desativado("Delivery desativado", "No momento não estamos recebendo pedidos de delivery pelo site.");
    return env.ASSETS.fetch(req);
  },
};

function desativado(t, d) {
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${t}</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#1c1714;color:#efe6da;font-family:-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif;text-align:center;padding:24px}h1{font-size:22px;margin:0 0 8px}p{opacity:.7;margin:0}</style></head>
<body><div><h1>${t}</h1><p>${d}</p></div></body></html>`;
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
