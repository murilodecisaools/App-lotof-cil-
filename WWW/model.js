/* Método da planilha "Lotofácil — resultados e modelo" portado para JavaScript.
   Mesmos parâmetros padrão do Painel da planilha. */
(function (root) {
  var CFG = {
    N: 50,            // janela de análise (concursos mais recentes)
    LAMBDA: 0.98,     // decaimento por concurso
    K: 20,            // força do prior (puxa para os 60% teóricos)
    P0: 0.6,          // 15/25
    PESO_FREQ: 0.7,   // peso da frequência no score (resto = atraso)
    TETO: 10,         // teto do atraso (concursos)
    R: 4,             // dezenas aleatórias por jogo
    VIES: 0.5,        // viés do sorteio aleatório pelo score
    PICK: 15,
    NUM: 25
  };

  function minmax(arr) {
    var mn = Math.min.apply(null, arr), mx = Math.max.apply(null, arr);
    return arr.map(function (v) { return mx === mn ? 0.5 : (v - mn) / (mx - mn); });
  }

  // draws: [{c: concurso, n: [15 dezenas]}] em qualquer ordem
  function calcular(draws, cfg) {
    cfg = cfg || CFG;
    var fim = 0, i, j;
    for (i = 0; i < draws.length; i++) if (draws[i].c > fim) fim = draws[i].c;
    var ini = fim - cfg.N + 1;
    var D = [], last = [];
    for (i = 0; i <= cfg.NUM; i++) { D.push(0); last.push(0); }
    var W = 0, nJanela = 0;
    for (i = 0; i < draws.length; i++) {
      var x = draws[i];
      for (j = 0; j < x.n.length; j++) if (x.c > last[x.n[j]]) last[x.n[j]] = x.c;
      if (x.c >= ini && x.c <= fim) {
        var w = Math.pow(cfg.LAMBDA, fim - x.c);
        W += w; nJanela++;
        for (j = 0; j < x.n.length; j++) D[x.n[j]] += w;
      }
    }
    var nums = [], p = [], atr = [];
    for (i = 1; i <= cfg.NUM; i++) {
      nums.push(i);
      p.push((D[i] + cfg.K * cfg.P0) / (W + cfg.K));
      atr.push(fim - last[i]);
    }
    var J = minmax(p);
    var Kk = minmax(atr.map(function (a) { return Math.min(a, cfg.TETO); }));
    var score = nums.map(function (n, k) { return cfg.PESO_FREQ * J[k] + (1 - cfg.PESO_FREQ) * Kk[k]; });
    var order = nums.map(function (n, k) { return k; })
      .sort(function (a, b) { return (score[b] - score[a]) || (a - b); });
    var rank = new Array(cfg.NUM);
    order.forEach(function (k, pos) { rank[k] = pos + 1; });
    return { fim: fim, ini: ini, W: W, nJanela: nJanela, p: p, atr: atr, score: score, rank: rank, order: order };
  }

  // Gera 1 jogo: núcleo (PICK-R de maior score) + R dezenas sorteadas
  // com probabilidade ponderada pelo score (chave = U^(1/peso)).
  function gerar(model, cfg, rnd) {
    cfg = cfg || CFG; rnd = rnd || Math.random;
    var nCore = cfg.PICK - cfg.R;
    var core = model.order.slice(0, nCore).map(function (k) { return k + 1; });
    var keyed = model.order.slice(nCore).map(function (k) {
      var w = Math.max(0.01, (1 - cfg.VIES) + cfg.VIES * model.score[k]);
      return { n: k + 1, key: Math.pow(rnd(), 1 / w) };
    });
    keyed.sort(function (a, b) { return b.key - a.key; });
    var extra = keyed.slice(0, cfg.R).map(function (o) { return o.n; });
    var asc = function (a, b) { return a - b; };
    return {
      numeros: core.concat(extra).sort(asc),
      nucleo: core.slice().sort(asc),
      aleatorias: extra.slice().sort(asc),
      base: model.fim
    };
  }

  var api = { CFG: CFG, calcular: calcular, gerar: gerar };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LotoModel = api;
})(typeof window !== "undefined" ? window : globalThis);
