(function () {
  var M = window.LotoModel, S = window.LotoStore, CFG = M.CFG;
  var $ = function (id) { return document.getElementById(id); };
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var jogoAtual = null;          // último jogo mostrado (do histórico)
  var atualizando = false;

  // ---------- utilidades ----------
  function fmtData(iso) {
    if (!iso) return "";
    var p = iso.slice(0, 10).split("-"); return p[2] + "/" + p[1] + "/" + p[0];
  }
  function fmtTs(iso) {
    var d = new Date(iso);
    return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function toast(msg) {
    var t = $("toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }
  function confirmar(msg) {
    return new Promise(function (res) {
      $("modalTxt").textContent = msg; $("modal").classList.remove("hidden");
      var fim = function (v) { $("modal").classList.add("hidden"); $("modalSim").onclick = $("modalNao").onclick = null; res(v); };
      $("modalSim").onclick = function () { fim(true); }; $("modalNao").onclick = function () { fim(false); };
    });
  }
  function chips(nums, opts) {
    opts = opts || {};
    return nums.map(function (n) {
      var c = "chip";
      if (opts.rnd && opts.rnd.indexOf(n) >= 0) c += " rnd";
      if (opts.hit && opts.hit.indexOf(n) >= 0) c += " hit";
      return '<span class="' + c + '">' + pad(n) + "</span>";
    }).join("");
  }
  function copiarTexto(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).then(function () { return true; }, function () { return fallbackCopy(txt); });
    }
    return Promise.resolve(fallbackCopy(txt));
  }
  function fallbackCopy(txt) {
    try {
      var ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); var ok = document.execCommand("copy"); document.body.removeChild(ta); return ok;
    } catch (e) { return false; }
  }

  // ---------- renderização ----------
  function renderUltimo() {
    var u = S.ultimo(S.todos());
    $("ultInfo").textContent = "nº " + u.c + (u.d ? " · " + fmtData(u.d) : "");
    $("ultChips").innerHTML = chips(u.n);
  }
  function renderSync() {
    var s = S.sync(), el = $("syncLine"), html;
    if (atualizando) html = "Atualizando resultados…";
    else if (!s) html = '<span class="off">Ainda não conferi a internet.</span> Toque em ⟳ para atualizar.';
    else if (s.ok) html = '<span class="ok">✓ Atualizado</span> em ' + fmtTs(s.okTs);
    else if (s.okTs) html = '<span class="off">Sem conexão com a fonte.</span> Última atualização: ' + fmtTs(s.okTs);
    else html = '<span class="off">Sem conexão com a fonte.</span> Usando a base salva no app.';
    el.innerHTML = html;
  }
  function renderJogo(animar) {
    var g = jogoAtual, grid = $("grid"), html = "", n;
    $("lgCore").textContent = CFG.PICK - CFG.R; $("lgRnd").textContent = CFG.R;
    for (n = 1; n <= CFG.NUM; n++) {
      var cls = "ball";
      if (g) cls += g.aleatorias.indexOf(n) >= 0 ? " rnd" : (g.numeros.indexOf(n) >= 0 ? " core" : "");
      if (g && animar && g.numeros.indexOf(n) >= 0) cls += " pop";
      html += '<div class="' + cls + '" style="animation-delay:' + (animar ? (n * 18) : 0) + 'ms">' + pad(n) + "</div>";
    }
    grid.innerHTML = html;
    if (g) {
      $("lista").textContent = g.numeros.map(pad).join(" ");
      $("jogoMeta").textContent = "base: concurso " + g.base + " · " + fmtTs(g.ts);
    } else {
      $("lista").textContent = "Toque em “Gerar novo jogo”";
      $("jogoMeta").textContent = "";
    }
  }
  function renderHist() {
    var h = S.historico(), draws = S.todos(), box = $("histLista");
    $("badgeHist").textContent = h.length; $("badgeHist").classList.toggle("hidden", !h.length);
    $("btnLimpar").classList.toggle("hidden", !h.length);
    if (!h.length) {
      $("resumo").innerHTML = "Os jogos que você gerar ficam salvos aqui.";
      box.innerHTML = '<div class="vazio">Nenhum jogo gerado ainda.<br>Vá em “Gerar” e toque no botão.</div>';
      return;
    }
    var conf = 0, soma = 0, itens = "";
    h.forEach(function (it) {
      var c = S.conferir(it, draws), foot;
      if (c.pendente) foot = '<span class="tag">Aguardando concurso ' + c.alvo + "</span>";
      else if (!c.valido) foot = '<span class="tag warn">Concurso ' + c.alvo + ": gerado sem confirmação online</span>";
      else { conf++; soma += c.acertos; foot = '<span class="tag ' + (c.acertos >= 11 ? "ok" : "") + '">' + c.acertos + " acertos · concurso " + c.alvo + "</span>"; }
      itens += '<div class="item"><div class="item-top"><span>' + fmtTs(it.ts) + " · base " + it.base + "</span></div>" +
        '<div class="chips">' + chips(it.numeros, { rnd: it.aleatorias, hit: c.acertadas }) + "</div>" +
        '<div class="item-foot">' + foot + '<span><button class="mini" data-copy="' + it.id + '">Copiar</button> <button class="mini" data-del="' + it.id + '">Excluir</button></span></div></div>';
    });
    var esperado = (CFG.PICK * CFG.PICK / CFG.NUM).toFixed(1).replace(".", ",");
    $("resumo").innerHTML = "<b>" + h.length + "</b> jogo(s) salvo(s) · <b>" + conf + "</b> conferido(s)" +
      (conf ? " · média de <b>" + (soma / conf).toFixed(1).replace(".", ",") + "</b> acertos" : "") +
      "<br><span class='mut'>Um jogo ao acaso acerta em média " + esperado + " dezenas. Cada jogo é conferido com o concurso seguinte ao da base.</span>";
    box.innerHTML = itens;
  }
  function renderTudo() { renderUltimo(); renderSync(); renderJogo(false); renderHist(); }

  // ---------- ações ----------
  function gerar() {
    var draws = S.todos(), model = M.calcular(draws), g = M.gerar(model);
    var item = S.salvarJogo(g);
    jogoAtual = item; renderJogo(true); renderHist();
    toast("Jogo salvo no histórico");
  }
  async function atualizar(manual) {
    if (atualizando) return;
    atualizando = true; $("btnSync").classList.add("spin"); renderSync();
    var r = await S.atualizar();
    atualizando = false; $("btnSync").classList.remove("spin");
    renderUltimo(); renderSync(); renderHist();
    if (manual) {
      if (r.ok && r.novos) toast(r.novos + (r.novos > 1 ? " concursos novos" : " concurso novo") + " (até o " + r.ultimo + ")");
      else if (r.ok) toast("Já está atualizado");
      else toast("Sem conexão com a fonte de resultados");
    } else if (r.ok && r.novos) toast("Resultados atualizados (concurso " + r.ultimo + ")");
  }
  function agendarMeiaNoite() {
    var agora = new Date(), alvo = new Date(agora);
    alvo.setHours(24, 5, 0, 0);                       // 00:05 do dia seguinte
    clearTimeout(agendarMeiaNoite._t);
    agendarMeiaNoite._t = setTimeout(function () { atualizar(false); agendarMeiaNoite(); }, alvo - agora);
  }
  function precisaAtualizar() {
    var s = S.sync(); if (!s || !s.okTs) return true;
    return (Date.now() - new Date(s.okTs).getTime()) > 15 * 60 * 1000;
  }

  // ---------- eventos ----------
  function init() {
    // logotipo (5x5 pontos)
    var mask = "1010101110110110111010101".split(""), dots = "";
    for (var i = 0; i < 25; i++) {
      var cx = 8 + (i % 5) * 8.5, cy = 8 + Math.floor(i / 5) * 8.5, on = mask[i] === "1";
      dots += '<circle cx="' + cx + '" cy="' + cy + '" r="2.8" fill="' + (on ? (i % 2 ? "#8EDBFF" : "#C4B5FD") : "#5B3AA8") + '"/>';
    }
    $("logoDots").innerHTML = dots;

    var hist = S.historico(); jogoAtual = hist.length ? hist[0] : null;
    renderTudo();

    document.querySelectorAll(".bar button").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".bar button").forEach(function (x) { x.classList.toggle("on", x === b); });
        document.querySelectorAll(".tab").forEach(function (t) { t.classList.toggle("active", t.id === "tab-" + b.dataset.tab); });
        if (b.dataset.tab === "hist") renderHist();
      });
    });
    $("btnGerar").addEventListener("click", gerar);
    $("btnSync").addEventListener("click", function () { atualizar(true); });
    $("btnCopiar").addEventListener("click", function () {
      if (!jogoAtual) { toast("Gere um jogo primeiro"); return; }
      copiarTexto(jogoAtual.numeros.map(pad).join(" ")).then(function (ok) { toast(ok ? "Números copiados" : "Não foi possível copiar"); });
    });
    $("btnLimpar").addEventListener("click", function () {
      confirmar("Apagar todos os jogos salvos no histórico?").then(function (ok) {
        if (ok) { S.limparHistorico(); jogoAtual = null; renderJogo(false); renderHist(); toast("Histórico apagado"); }
      });
    });
    $("histLista").addEventListener("click", function (e) {
      var t = e.target, id;
      if ((id = t.getAttribute("data-del"))) {
        S.apagarJogo(id);
        var h = S.historico(); jogoAtual = h.length ? h[0] : null; renderJogo(false); renderHist();
      } else if ((id = t.getAttribute("data-copy"))) {
        var it = S.historico().filter(function (x) { return x.id === id; })[0];
        if (it) copiarTexto(it.numeros.map(pad).join(" ")).then(function (ok) { toast(ok ? "Números copiados" : "Não foi possível copiar"); });
      }
    });

    // atualização automática: ao abrir, ao voltar a internet, ao voltar para o app e 00:05
    atualizar(false);
    window.addEventListener("online", function () { atualizar(false); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden && precisaAtualizar()) atualizar(false); });
    setInterval(function () { if (!document.hidden && precisaAtualizar()) atualizar(false); }, 20 * 60 * 1000);
    agendarMeiaNoite();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
