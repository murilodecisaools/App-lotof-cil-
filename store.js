/* Camada de dados: base embutida + concursos baixados + histórico (localStorage) + atualização online. */
(function (root) {
  var KEY_EXTRA = "lm_extra", KEY_HIST = "lm_hist", KEY_SYNC = "lm_sync";
  var NUM = 25, PICK = 15;

  // Fontes em ordem de tentativa (a 1ª que responder um concurso válido vale).
  var FONTES = [
    { nome: "Caixa", url: function (n) { return "https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil" + (n ? "/" + n : ""); } },
    { nome: "API Guidi", url: function (n) { return "https://api.guidi.dev.br/loteria/lotofacil/" + (n ? n : "ultimo"); } }
  ];

  function lsGet(k, def) { try { var v = root.localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function lsSet(k, v) { try { root.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // ---------- dados ----------
  function todos() {
    var mapa = {}, i, base = root.LM_BASE || [], extra = lsGet(KEY_EXTRA, []);
    for (i = 0; i < base.length; i++) mapa[base[i][0]] = { c: base[i][0], d: base[i][1], n: base[i][2] };
    for (i = 0; i < extra.length; i++) mapa[extra[i].c] = extra[i];
    return Object.keys(mapa).map(function (k) { return mapa[k]; }).sort(function (a, b) { return a.c - b.c; });
  }
  function ultimo(draws) { return draws[draws.length - 1]; }

  // ---------- leitura das respostas das APIs ----------
  function parseData(s) {
    if (!s) return null; s = String(s);
    var m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m) return m[3] + "-" + m[2] + "-" + m[1];
    m = s.match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : null;
  }
  function parseResultado(o) {
    if (Array.isArray(o)) o = o[0];
    if (!o || typeof o !== "object") return null;
    var c = Number(o.numero != null ? o.numero : o.concurso);
    var raw = o.listaDezenas || o.dezenas || o.dezenasSorteadasOrdemSorteio;
    if (!isFinite(c) || !Array.isArray(raw)) return null;
    var n = raw.map(Number).filter(function (x) { return isFinite(x); });
    var uniq = {}; n.forEach(function (x) { uniq[x] = 1; });
    if (n.length !== PICK || Object.keys(uniq).length !== PICK) return null;
    if (n.some(function (x) { return x < 1 || x > NUM; })) return null;
    n.sort(function (a, b) { return a - b; });
    return { c: c, d: parseData(o.dataApuracao || o.data), n: n };
  }
  function getJSON(url, ms) {
    var req = root.fetch(url, { headers: { Accept: "application/json" } }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
    var to = new Promise(function (_, rej) { setTimeout(function () { rej(new Error("tempo esgotado")); }, ms || 12000); });
    return Promise.race([req, to]);
  }
  async function buscar(n) {
    for (var i = 0; i < FONTES.length; i++) {
      try {
        var r = parseResultado(await getJSON(FONTES[i].url(n)));
        if (r && (!n || r.c === n)) return r;
      } catch (e) { /* tenta a próxima fonte */ }
    }
    return null;
  }

  // ---------- atualização ----------
  var rodando = false;
  async function atualizar() {
    if (rodando) return { ok: false, ocupado: true };
    rodando = true;
    try {
      var ult = await buscar(null);
      if (!ult) { saveSync(false); return { ok: false, offline: true }; }
      var draws = todos(), max = ultimo(draws).c, novos = 0;
      if (ult.c > max) {
        var extra = lsGet(KEY_EXTRA, []);
        for (var n = max + 1; n <= ult.c && n <= max + 150; n++) {
          var r = (n === ult.c) ? ult : await buscar(n);
          if (!r) break;
          if (!r.d) r.d = null;
          extra.push(r); novos++;
          if (n !== ult.c) await sleep(250);
        }
        lsSet(KEY_EXTRA, extra);
      }
      var completo = ultimo(todos()).c >= ult.c;
      saveSync(completo);
      return { ok: true, novos: novos, ultimo: ultimo(todos()).c, completo: completo };
    } catch (e) {
      saveSync(false); return { ok: false, erro: String(e && e.message || e) };
    } finally { rodando = false; }
  }
  function saveSync(ok) {
    var antigo = lsGet(KEY_SYNC, {});
    lsSet(KEY_SYNC, { ts: new Date().toISOString(), ok: !!ok, okTs: ok ? new Date().toISOString() : (antigo.okTs || null) });
  }
  function sync() { return lsGet(KEY_SYNC, null); }
  // dados confirmados online nas últimas 'horas' horas?
  function dadosFrescos(horas) {
    var s = sync(); if (!s || !s.okTs) return false;
    return (Date.now() - new Date(s.okTs).getTime()) < (horas || 12) * 3600 * 1000;
  }

  // ---------- histórico ----------
  function historico() { return lsGet(KEY_HIST, []); }
  function salvarJogo(g) {
    var h = historico();
    var item = { id: Date.now() + "-" + Math.floor(Math.random() * 1e4), ts: new Date().toISOString(), base: g.base,
                 numeros: g.numeros, aleatorias: g.aleatorias, verificado: dadosFrescos(12) };
    h.unshift(item); if (h.length > 1000) h.length = 1000;
    lsSet(KEY_HIST, h); return item;
  }
  function apagarJogo(id) { lsSet(KEY_HIST, historico().filter(function (x) { return x.id !== id; })); }
  function limparHistorico() { lsSet(KEY_HIST, []); }

  // Confere o jogo contra o concurso seguinte ao da base (base + 1).
  function conferir(item, draws) {
    var alvo = item.base + 1, d = null, i;
    for (i = 0; i < draws.length; i++) if (draws[i].c === alvo) { d = draws[i]; break; }
    if (!d) return { alvo: alvo, pendente: true };
    var set = {}; d.n.forEach(function (x) { set[x] = 1; });
    var hit = item.numeros.filter(function (x) { return set[x]; });
    return { alvo: alvo, pendente: false, acertos: hit.length, acertadas: hit, valido: item.verificado !== false };
  }

  var api = { todos: todos, ultimo: ultimo, parseResultado: parseResultado, atualizar: atualizar, sync: sync, dadosFrescos: dadosFrescos,
              historico: historico, salvarJogo: salvarJogo, apagarJogo: apagarJogo, limparHistorico: limparHistorico, conferir: conferir };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LotoStore = api;
})(typeof window !== "undefined" ? window : globalThis);
