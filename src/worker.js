/* KEVÃO · ponte para o servidor de dados.
   Tudo que chega em /sb/... é repassado ao Supabase. Assim os aparelhos só
   precisam alcançar o endereço do site (funciona mesmo em internet que bloqueia o Supabase).
   O resto (telas, fotos, vídeos) continua servido direto pelos arquivos estáticos. */
const ALVO = "https://rahgwjqdghchkkpydjrh.supabase.co";

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/sb" || url.pathname.startsWith("/sb/")) return ponte(req, url);
    return env.ASSETS.fetch(req);
  },
};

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
