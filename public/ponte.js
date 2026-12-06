/* KEVÃO · ponte de conexão
   Os aparelhos falam com o servidor de dados passando pelo próprio endereço do site (/sb).
   Se a ponte falhar, tenta o caminho direto; se o direto falhar, tenta a ponte. Fica no que funcionou. */
(function () {
  var DIRETO = "https://rahgwjqdghchkkpydjrh.supabase.co";
  var h = location.hostname;
  var temPonte = location.protocol === "https:" && !/^(localhost|127\.0\.0\.1)$/.test(h);
  try { if (localStorage.getItem("kv_ponte_teste")) temPonte = true; } catch (e) {}
  var PONTE = temPonte ? location.origin + "/sb" : null;
  var CHAVE = "kv_caminho";
  var modo = "ponte";
  try { var m = sessionStorage.getItem(CHAVE); if (m === "direto" || m === "ponte") modo = m; } catch (e) {}
  if (!PONTE) modo = "direto";
  function salva(m) { modo = m; try { sessionStorage.setItem(CHAVE, m); } catch (e) {} }

  var fetchOrig = window.fetch.bind(window);
  function troca(url, de, para) { return para + url.slice(de.length); }
  function urlDe(input) { return typeof input === "string" ? input : (input && input.url) || String(input); }

  async function tenta(url, init, input) {
    // Request com corpo já consumido não pode ser reaproveitado: monta de novo a partir da URL
    if (typeof input !== "string" && input && input.url) {
      init = Object.assign({ method: input.method, headers: input.headers }, init || {});
    }
    return fetchOrig(url, init);
  }

  window.fetch = async function (input, init) {
    var url = urlDe(input);
    var ehDireto = url.indexOf(DIRETO) === 0, ehPonte = PONTE && url.indexOf(PONTE) === 0;
    if (!PONTE || (!ehDireto && !ehPonte)) return fetchOrig(input, init);
    var base = ehDireto ? DIRETO : PONTE;
    var preferido = modo === "ponte" ? PONTE : DIRETO, outro = modo === "ponte" ? DIRETO : PONTE;
    try {
      var r = await tenta(troca(url, base, preferido), init, input);
      if (preferido === PONTE && r.status === 502 && r.headers.get("x-kv-ponte") === "erro") throw new Error("ponte");
      return r;
    } catch (e) {
      if (init && init.signal && init.signal.aborted) throw e;
      var r2 = await tenta(troca(url, base, outro), init, input);
      salva(outro === PONTE ? "ponte" : "direto");
      return r2;
    }
  };

  // URL que as telas devem usar (a do tempo real também passa por aqui)
  window.KV_BASE = PONTE && modo === "ponte" ? PONTE : DIRETO;
  window.KV_DIRETO = DIRETO;
  window.KV_PONTE = PONTE;
})();
