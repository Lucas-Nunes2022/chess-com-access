// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Lucas Nunes Costa
(function () {
  'use strict';
  if (window.__xaCarregado) return;
  window.__xaCarregado = true;
  const VERSAO = '0.2.5';
  const XA = window.XA, OPCOES = window.XAI.OPCOES, LINGUAS = window.XAI.T;
  // LOCK: bot games only, until Chess.com gives authorization.
  const permitido = () => /^\/([a-z]{2}(-[A-Z]{2})?\/)?play\/computer\b/.test(location.pathname);

  let cfg = null, vivas = [], vez = 0, fila = [], tFila = 0;
  let painel, campo, log, tab, tabela, partes = {}, botoes = {}, celulas = {};
  let casaFoco = 'e4', origem = null, virado = null, ocupado = false, desistir = 0;
  let sans = [], fenVisto = '', eraJogo = false, eraEscolha = false, saudou = false, minhaCor = 0, ultimaCorMontada = 0;
  let varre = { chave: '', i: -1 }, tRever = 0, tResumo = 0;

  const t = () => XA.tx(cfg);
  const fmt = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]);
  const board = () => document.querySelector('wc-chess-board');
  const G = () => board()?.game;
  const el = (n, p, ...f) => { const e = Object.assign(document.createElement(n), p); e.append(...f); return e; };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const por = (e, s) => { if (e && e.textContent !== s) e.textContent = s; };
  const visivel = e => !!e.offsetWidth;
  const rotuloDe = b => (b.getAttribute('aria-label') || b.innerText || '').trim();

  const RE = {
    desistir: /^(desistir|abandonar|rendirse|resign)$/i,
    voltar: /^(desfazer|voltar lance|deshacer|undo|takeback)$/i,
    revanche: /^(revanche|revancha|rematch)$/i,
    novo: /^(novo|nuevo|new) (bot|oponente|rival|opponent)$/i
  };
  const botoesSite = () => [...document.querySelectorAll('button')].filter(b => visivel(b) && !painel?.contains(b));
  const achar = re => botoesSite().find(b => re.test(rotuloDe(b)));

  // The bot selection screen also reports "playing", with no moves, hence the extra checks.
  function jogando(g) {
    if (!g || g.getMode?.().name !== 'playing' || g.isGameOver() || noEscolher()) return false;
    if ((g.getHistorySANs() || []).length) return true;
    if (achar(RE.desistir)) return true;
    return !botoesSite().some(b => b.closest('#board-layout-sidebar') && /primary/.test(b.getAttribute('class') || ''));
  }
  // Game setup screen: bot, time and color are the site's own controls.
  const lateral = () => document.querySelector('#board-layout-sidebar');
  const noEscolher = () => !!lateral()?.querySelector('.play-side-selector-option') && !!lateral().querySelector('li.bot-component');
  const acabou = g => !!g && (g.isGameOver() || (g.getResult?.() || '*') !== '*');

  function carregarCfg() {
    let salvo = null;
    try { salvo = JSON.parse(localStorage.getItem('xa-cfg')); } catch { /* use defaults */ }
    cfg = XA.validar(salvo, (document.documentElement.lang || navigator.language || 'en').slice(0, 2).toLowerCase());
  }
  function mudar(chave, valor) {
    cfg[chave] = valor;
    try { localStorage.setItem('xa-cfg', JSON.stringify(cfg)); } catch { /* applies to this page only */ }
    if (chave === 'lingua') {
      const foco = document.activeElement?.id, aberto = partes.config?.open;
      criar(); partes.config.open = !!aberto;
      if (foco) document.getElementById(foco)?.focus();
      // The live region was just recreated: give the screen reader time to notice it.
      setTimeout(() => falar(t().lingua), 300);
    } else { pintar(); resumo(); falar(t().salvo); }
  }

  // The history is not a live region: trimming old items must not trigger re-reading.
  // Announcements alternate between two regions, so repeated text is read too.
  function falar(s) {
    if (!log || !s) return;
    log.append(el('div', { textContent: s }));
    while (log.childElementCount > 30) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    fila.push(s);
    if (!tFila) tFila = setTimeout(anunciar, 120);
  }
  function anunciar() {
    tFila = 0;
    if (!painel || !fila.length) { fila = []; return; }
    vivas[vez].textContent = '';
    vez = 1 - vez;
    vivas[vez].textContent = fila.join('. ');
    fila = [];
  }

  function criar() {
    if (!cfg) carregarCfg();
    const h = (n, s) => el('h' + n, { textContent: s });
    const antigo = painel;
    log = el('div', { id: 'xa-log' });
    vivas = [0, 1].map(() => {
      const v = el('div', { className: 'xa-viva' });
      v.setAttribute('aria-live', 'polite'); v.setAttribute('aria-atomic', 'true');
      return v;
    });
    fila = []; vez = 0;
    campo = el('input', { id: 'xa-campo', type: 'text', autocomplete: 'off', spellcheck: false });
    partes = {
      estado: el('p', {}), ultimo: el('p', {}), relogios: el('p', {}),
      w: el('ul', {}), b: el('ul', {}), lances: el('ol', {}),
      config: el('details', { id: 'xa-config' }, el('summary', { id: 'xa-summary', textContent: t().config }))
    };
    for (const k in OPCOES) {
      const sel = el('select', { id: 'xa-cfg-' + k }, ...OPCOES[k].map(v => el('option', { value: v, textContent: t().cfg[`${k}.${v}`] })));
      sel.value = cfg[k];
      sel.onchange = () => mudar(k, sel.value);
      partes.config.append(el('p', {}, el('label', { htmlFor: sel.id, textContent: t().cfg[k] + ' ' }), sel));
    }
    tabela = el('table', { id: 'xa-tabela' });
    tab = el('div', { id: 'xa-tab' });
    tab.setAttribute('role', 'application'); tab.setAttribute('aria-label', t().interativo);
    painel = el('section', { id: 'xa-painel', lang: cfg.lingua },
      h(2, t().titulo), el('label', { htmlFor: 'xa-campo', textContent: t().campo + ' ' }), campo,
      h(3, t().estado), partes.estado, h(3, t().ultimo), partes.ultimo, h(3, t().relogios), partes.relogios,
      h(3, t().pecasT), h(4, t().brancas), partes.w, h(4, t().pretas), partes.b,
      h(3, t().tabela), tabela, h(3, t().lances), partes.lances,
      h(3, t().interativo), tab, h(3, t().mensagens), log,
      h(3, t().config), partes.config,
      el('h3', { id: 'xa-ajuda', tabIndex: -1, textContent: t().ajudaT }), el('div', {}, ...t().ajuda.map(a => el('p', { textContent: a }))), ...vivas);
    painel.setAttribute('aria-label', t().titulo);
    if (antigo?.isConnected) antigo.replaceWith(painel); else document.body.prepend(painel);
    montar(); resumo();
  }

  // Two boards: the table, to read in browse mode, and the interactive one, with its own keys.
  function montar() {
    const inv = virado === null ? minhaCor === 2 : virado;
    const cols = inv ? [...XA.COLUNAS].reverse() : [...XA.COLUNAS];
    const filas = inv ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
    botoes = {}; celulas = {};
    const cab = el('tr', {}, el('td', {}), ...cols.map(c => el('th', { scope: 'col', textContent: c })));
    tabela.replaceChildren(el('caption', { textContent: t().tabela }), el('thead', {}, cab), el('tbody', {}, ...filas.map(n =>
      el('tr', {}, el('th', { scope: 'row', textContent: String(n) }), ...cols.map(c => {
        const b = el('button', { type: 'button', tabIndex: -1 });
        b.onclick = () => escolher(c + n);
        celulas[c + n] = b;
        return el('td', {}, b);
      })))));
    tab.replaceChildren();
    filas.forEach((n, l) => cols.forEach((c, i) => {
      const q = c + n, b = el('button', { type: 'button', tabIndex: q === casaFoco ? 0 : -1 });
      if ((l + i) % 2) b.className = 'esc';
      b.onfocus = () => { if (casaFoco !== q) { botoes[casaFoco].tabIndex = -1; casaFoco = q; } b.tabIndex = 0; };
      b.onclick = () => escolher(q);
      botoes[q] = b; tab.append(b);
    }));
    tab.dataset.inv = inv ? '1' : '';
    pintar();
  }

  const FIG = { wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔', bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚' };
  function pintar() {
    const g = G(); if (!g || !painel) return;
    const casas = XA.lerFen(g.getFEN());
    for (const q in botoes) {
      const p = casas[q], rotulo = XA.rotuloCasa(q, p, cfg) + (q === origem ? ', ' + t().selecionada : '');
      for (const b of [botoes[q], celulas[q]]) {
        if (b.getAttribute('aria-label') !== rotulo) b.setAttribute('aria-label', rotulo);
        por(b, p ? FIG[p.c + p.t] : '');
        b.classList.toggle('sel', q === origem);
      }
    }
  }

  const linhaAtual = g => g.getCurrentFullLine?.() || [];
  const numerado = (l, i) => `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${XA.falarLance(l, cfg)}`;
  // Text of the move the board is currently showing (move review).
  function lanceAtual() {
    const g = G(), l = linhaAtual(g);
    return l.length ? numerado(l[l.length - 1], l.length - 1) : t().comeco;
  }
  // During the game, always the last move played. Afterwards, the move being shown.
  function lanceDoL() {
    const g = G(), l = linhaAtual(g);
    return jogando(g) || g.isAtEndOfLine() ? g.getLastMove?.() : l[l.length - 1];
  }
  const ultimo = () => { const l = lanceDoL(); return l ? XA.falarLance(l, cfg) : t().comeco; };

  function situacao() {
    const g = G();
    if (jogando(g)) return g.getTurn() === g.getPlayingAs() ? t().suaVez : t().vezDele;
    return acabou(g) ? resultado() : t().semPartida;
  }
  const resultado = () => ({ '1-0': t().fimB, '0-1': t().fimP, '1/2-1/2': t().fimE })[G()?.getResult?.()] || t().fimX;

  const areaTexto = (lado, seletor) => [...document.querySelectorAll(`#board-layout-player-${lado} ${seletor}`)].map(e => e.innerText.trim()).filter(Boolean)[0] || '';
  function relogios() {
    const ler = l => (areaTexto(l, '.move-time-content, [class*="clock-time"]').match(/\d+(:\d+)+([.,]\d)?/) || [''])[0];
    const eu = ler('bottom'), ele = ler('top');
    return eu || ele ? `${t().eu} ${eu || '-'}. ${t().ele} ${ele || '-'}` : t().semRelogio;
  }
  const oponente = () => `${areaTexto('top', '[class*="username"]') || t().desconhecido} ${areaTexto('top', '[class*="rating"]').replace(/[()]/g, '')}`.trim();

  // Reading sections. Only touches what changed in the DOM, so browse mode is not disturbed.
  function resumo() {
    const g = G(); if (!g || !painel) return;
    const lista = (ul, itens) => {
      if (ul.dataset.v === itens.join('|') && ul.childElementCount) return;
      ul.dataset.v = itens.join('|');
      ul.replaceChildren(...itens.map(x => el('li', { textContent: x })));
    };
    por(partes.estado, situacao()); por(partes.ultimo, ultimo()); por(partes.relogios, relogios());
    for (const k of ['w', 'b']) lista(partes[k], XA.pecasDaCor(g.getFEN(), k, cfg));
    const h = (g.getHistorySANs() || []).slice(), r = [];
    const linha = g.isAtEndOfLine() ? linhaAtual(g) : [];
    const fala = i => XA.falarLance(linha[i]?.san === h[i] ? linha[i] : { san: h[i] }, cfg);
    for (let i = 0; i < h.length; i += 2) r.push(fala(i) + (h[i + 1] ? ', ' + fala(i + 1) : ''));
    lista(partes.lances, r.length ? r : [t().semLances]);
  }

  const ir = q => { if (botoes[q]) botoes[q].focus(); };

  function ponteiro(alvo, tipo, x, y) {
    alvo.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons: tipo === 'pointerup' ? 0 : 1, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
  }
  function clicarCasa(q) {
    const b = board(), r = b.getBoundingClientRect(), inv = !!b.game.getOptions().flipped;
    const f = XA.COLUNAS.indexOf(q[0]), n = +q[1];
    const x = r.left + ((inv ? 7 - f : f) + .5) * r.width / 8, y = r.top + ((inv ? n - 1 : 8 - n) + .5) * r.height / 8;
    ponteiro(b, 'pointerdown', x, y); ponteiro(b, 'pointerup', x, y);
  }

  async function jogar(l) {
    const g = G();
    if (ocupado) return falar(t().aguarde);
    if (!permitido() || !minhaVez(g)) return;
    if (l.promotion && l.promotion !== 'q' && g.getOptions().autoPromote) return falar(t().autoPromo);
    ocupado = true;
    try {
      const antes = g.getFEN(), cor = g.getPlayingAs() === 1 ? 'w' : 'b';
      clicarCasa(l.from); await espera(150);
      clicarCasa(l.to);
      for (let i = 0; i < 20 && g.getFEN() === antes; i++) {
        await espera(100);
        const p = l.promotion && g.getFEN() === antes && document.querySelector(`.promotion-piece.${cor}${l.promotion}`);
        if (p) {
          const r = p.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
          ponteiro(p, 'pointerdown', x, y); ponteiro(p, 'pointerup', x, y);
          await espera(200);
          if (g.getFEN() === antes && p.isConnected) { p.click(); await espera(200); }
        }
      }
      if (g.getFEN() === antes) falar(t().naoAceito);
      else origem = null;
    } finally { ocupado = false; pintar(); }
  }

  function minhaVez(g) {
    if (acabou(g)) { falar(t().acabou); return false; }
    if (!jogando(g)) { falar(t().semPartida); return false; }
    if (!g.isAtEndOfLine()) { g.selectLineEnd(); pintar(); falar(t().revendo); return false; }
    if (g.getTurn() !== g.getPlayingAs()) { falar(t().naoVez); return false; }
    return true;
  }

  function tentar(s) {
    const g = G();
    if (!minhaVez(g)) return;
    const r = XA.acharLance(s, g.getLegalMoves(), cfg);
    if (r.erro) falar(r.erro); else return jogar(r.lance);
  }

  function escolher(q) {
    const g = G();
    if (!minhaVez(g)) return;
    const p = XA.lerFen(g.getFEN())[q], minha = g.getPlayingAs() === 1 ? 'w' : 'b';
    if (p && p.c === minha) {
      if (origem === q) { origem = null; falar(t().cancelada); }
      else { origem = q; falar(fmt(t().selecao, `${XA.descrever(p, cfg)} ${XA.casa(q, cfg)}`)); }
      return pintar();
    }
    if (!origem) return falar(t().nadaSel);
    const l = g.getLegalMoves().find(x => x.from === origem && x.to === q && (!x.promotion || x.promotion === 'q'));
    if (!l) return falar(t().ilegal + XA.casa(q, cfg));
    jogar(l);
  }

  function rever(qual) {
    const g = G(), n = linhaAtual(g).length, total = (g.getHistorySANs() || []).length;
    if (!total) return falar(t().semLances);
    if (qual === 'prev' && n === 0) return falar(t().comeco);
    if (qual === 'next' && n >= total) return falar(t().fimLances);
    ({ prev: () => g.moveBackward(), next: () => g.moveForward(), first: () => g.selectLineStart(), end: () => g.selectLineEnd() })[qual]();
    origem = null;
    clearTimeout(tRever); tRever = setTimeout(() => { pintar(); resumo(); falar(lanceAtual()); }, 150);
  }

  const texto1 = e => (e?.innerText || '').trim().split('\n')[0].trim();
  const botaoTempo = () => [...lateral().querySelectorAll('button[class*="time-selector-button"]')];
  const selecionado = e => /selected-border/.test(e.getAttribute('class') || '');
  const lis = () => [...lateral().querySelectorAll('li.bot-component')];
  const nomeBot = li => (li.querySelector('img')?.alt || '').replace(/-BOT$/i, '');
  const botAtual = () => { const li = lis().find(x => [...x.querySelectorAll('img')].some(selecionado)); return li ? nomeBot(li) : texto1(lateral().querySelector('.selected-bot-introduction-info')); };
  function resumoEscolha() {
    const tempo = botaoTempo().find(selecionado), lados = [...lateral().querySelectorAll('.play-side-selector-option')];
    const cor = [t().brancas, t().sorteio, t().pretas][lados.findIndex(selecionado)] || '-';
    return fmt(t().escolha, botAtual() || '-', tempo ? texto1(tempo) : '-', cor);
  }
  const falarEscolha = () => setTimeout(() => { if (noEscolher()) falar(resumoEscolha()); }, 500);
  async function escolherBot(nome) {
    if (!nome) return falar(fmt(t().bots, lis().map(nomeBot).join(', ')));
    let i = XA.acharNome(nome, lis().map(nomeBot));
    // Bots of collapsed groups are not in the page until the group is opened.
    for (const grupo of [...lateral().querySelectorAll('.bot-group-accordion-component')]) {
      if (i >= 0) break;
      if (grupo.querySelector('li.bot-component')) continue;
      grupo.querySelector('.bot-group-accordion-toggleClickArea')?.click();
      await espera(400);
      if (!noEscolher()) return;
      i = XA.acharNome(nome, lis().map(nomeBot));
    }
    if (i < 0) return falar(t().semBot + nome);
    const alvo = nomeBot(lis()[i]);
    lis()[i].click();
    await espera(500);
    if (!noEscolher()) return;
    falar(botAtual() === alvo ? resumoEscolha() : t().botFechado + alvo);
  }
  function escolherTempo(x) {
    const bs = botaoTempo(), opcoes = [...new Set(bs.map(texto1))].join(', ');
    if (!x) return falar(fmt(t().tempos, opcoes));
    const b = bs.find(k => XA.tempo(texto1(k)) === XA.tempo(x));
    if (!b) return falar(fmt(t().semTempo, opcoes));
    b.click(); falarEscolha();
  }
  function escolherCor(x) {
    const i = ['w', 'r', 'b'].indexOf((x || '').toLowerCase());
    const alvo = lateral().querySelectorAll('.play-side-selector-option')[i];
    if (!alvo) return falar(t().usoCor);
    alvo.click(); falarEscolha();
  }
  function comecar() {
    const b = [...lateral().querySelectorAll('button')].filter(x => visivel(x) && /primary/.test(x.getAttribute('class') || ''));
    if (b.length) b[b.length - 1].click(); else falar(t().semBotao);
  }

  function clicarBotao(re) {
    const b = achar(re);
    if (!b) { falar(t().semBotao); return false; }
    b.click(); return true;
  }
  async function desistencia() {
    if (!jogando(G())) return falar(acabou(G()) ? t().acabou : t().semPartida);
    if (Date.now() - desistir > 10000) { desistir = Date.now(); return falar(t().desistir2); }
    desistir = 0;
    if (!clicarBotao(RE.desistir)) return;
    // The site asks for confirmation; the player already confirmed with the second Enter.
    for (let i = 0; i < 15 && jogando(G()); i++) {
      await espera(100);
      const sim = botoesSite().find(b => b.closest('#board-layout-sidebar') && /danger/.test(b.getAttribute('class') || '') && RE.desistir.test(rotuloDe(b)));
      if (sim) { sim.click(); falar(t().desistiu); return; }
    }
    if (jogando(G())) falar(t().semBotao);
  }

  function comando(bruto) {
    const s = bruto.trim();
    // Enter on the empty field confirms a pending resignation and does nothing else.
    if (!s) return desistir && Date.now() - desistir <= 10000 ? desistencia() : undefined;
    const g = G(); if (!g) return falar(t().semTab);
    const fen = g.getFEN(), [c0, a, resto] = s.split(/\s+/), c = c0.toLowerCase(), so = !a;
    if (c !== 'resign' && c !== 'desistir' && c !== 'abandonar') desistir = 0;
    if (resto === undefined) {
      if (c === 'p' || c === 'piece') return falar(so || a.length === 1 ? XA.listarPecas(fen, a, cfg) : t().usoP);
      if (c === 's' || c === 'scan') return falar(/^[a-h1-8]$/i.test(a || '') ? XA.listarLinha(fen, a.toLowerCase(), cfg) : t().usoS);
      if (c === 'b' || c === 'board') {
        if (a && !/^[a-h][1-8]$/i.test(a)) return falar(t().casaInv);
        return ir(a ? a.toLowerCase() : casaFoco);
      }
      if (c === 'lang' && OPCOES.lingua.includes(a)) return mudar('lingua', a);
    }
    if (['play', 'start', 'bot', 'bots', 'time', 'color'].includes(c)) {
      if (!noEscolher()) return falar(t().soEscolha);
      const arg = s.slice(c0.length).trim();
      if (c === 'time') return escolherTempo(arg);
      if (c === 'color') return escolherCor(arg);
      return c === 'bot' || c === 'bots' ? escolherBot(arg) : comecar();
    }
    if (so) switch (c) {
      case 'l': case 'last': return falar(ultimo());
      case 'c': case 'clock': return falar(relogios());
      case 'o': return falar(oponente());
      case 'm': case 'moves': return falar((g.getHistorySANs() || []).map(x => XA.falarLance({ san: x }, cfg)).join('; ') || t().semLances);
      case 't': return falar(situacao());
      case 'r': case 'result': return falar(acabou(g) ? resultado() : situacao());
      case 'prev': case 'anterior': return rever('prev');
      case 'next': case 'proximo': case 'próximo': case 'siguiente': return rever('next');
      case 'first': return rever('first');
      case 'end': return rever('end');
      case 'takeback': case 'voltar': case 'deshacer':
        if (!jogando(g)) return falar(acabou(g) ? t().acabou : t().semPartida);
        return void (clicarBotao(RE.voltar) && falar(t().voltou));
      case 'resign': case 'desistir': case 'abandonar': return desistencia();
      case 'rematch': case 'revanche': case 'revancha': return jogando(g) ? falar(situacao()) : void clicarBotao(RE.revanche);
      case 'new': return noEscolher() ? falar(resumoEscolha()) : jogando(g) ? falar(situacao()) : void clicarBotao(RE.novo);
      case 'draw': case 'abort': return falar(t().soHumano);
      case 'config': case 'settings': partes.config.open = true; return document.getElementById('xa-cfg-lingua').focus();
      case 'help': case 'ajuda': case 'ayuda': case '?': return document.getElementById('xa-ajuda').focus();
    }
    return tentar(s);
  }

  function teclaTabuleiro(e) {
    const g = G(); if (!g || e.ctrlKey || e.metaKey) return false;
    const inv = !!tab.dataset.inv, q = casaFoco, fen = g.getFEN(), k = e.key, kk = k.toLowerCase();
    let f = XA.COLUNAS.indexOf(q[0]), n = +q[1];
    const setas = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (e.code === 'KeyX') {
      const chave = q + e.altKey + e.shiftKey;
      varre = { chave, i: varre.chave === chave ? (varre.i + 1) % 4 : 0 };
      falar(XA.raio(fen, q, e.altKey, e.shiftKey ? 3 - varre.i : varre.i, inv, cfg)); return true;
    }
    if (e.altKey) return false;
    if (setas[k]) {
      const s = inv ? -1 : 1; f += setas[k][0] * s; n += setas[k][1] * s;
      if (f < 0 || f > 7 || n < 1 || n > 8) falar(t().borda); else ir(XA.COLUNAS[f] + n);
      return true;
    }
    if (/^Digit[1-8]$/.test(e.code)) { const d = +e.code[5]; ir(e.shiftKey ? XA.COLUNAS[d - 1] + n : q[0] + d); return true; }
    if (e.shiftKey && (kk === 'a' || kk === 'd')) { rever(kk === 'a' ? 'prev' : 'next'); return true; }
    if (kk.length === 1 && 'kqrbnp'.includes(kk)) {
      const casas = XA.lerFen(fen), ordem = Object.keys(botoes).sort();
      if (e.shiftKey) ordem.reverse();
      const i = ordem.indexOf(q), alvo = ordem.slice(i + 1).concat(ordem.slice(0, i)).find(x => casas[x]?.t === kk);
      if (alvo) ir(alvo); else falar(t().nenhumaOutra);
      return true;
    }
    if (kk === 'm') {
      const de = origem || q;
      const todos = g.getLegalMoves().filter(l => l.from === de && (!l.promotion || l.promotion === 'q') && (!e.shiftKey || l.captured));
      falar(todos.map(l => XA.casa(l.to, cfg) + (l.captured ? ` ${t().captura} ${t().pecas[l.captured][0]}` : '')).join(', ') || t().semLances); return true;
    }
    if (k === ' ' || k === 'Enter') { if (!e.repeat) escolher(q); return true; }
    if (k === 'Escape' && origem) { origem = null; pintar(); falar(t().cancelada); return true; }
    const acoes = {
      i: () => campo.focus(), o: () => falar(`${XA.casa(q, cfg)} ${XA.descrever(XA.lerFen(fen)[q], cfg)}`),
      l: () => falar(ultimo()), t: () => falar(relogios()), f: () => { virado = !inv; montar(); falar(t().virado); ir(q); },
      c: () => {
        const l = lanceDoL(), m = l && l.san.match(/x([a-h][1-8])/);
        if (!m) return falar(t().semCaptura);
        const p = l.beforeFen && XA.lerFen(l.beforeFen)[m[1]];
        falar(t().capturado + (p ? XA.descrever(p, cfg) : t().passant));
      }
    };
    if (!e.shiftKey && Object.hasOwn(acoes, kk)) { acoes[kk](); return true; }
    return false;
  }

  // Window capture: keeps the site shortcuts from receiving what is typed in the panel.
  function teclado(e) {
    if (e.type === 'keydown' && e.altKey && e.shiftKey && e.code === 'KeyM' && painel && permitido()) {
      e.preventDefault(); e.stopImmediatePropagation(); campo.focus(); return;
    }
    if (!painel || !(e.target instanceof Node) || !painel.contains(e.target)) return;
    e.stopImmediatePropagation();
    if (tab.contains(e.target)) {
      // Prevents the native button click on keyup, which would play twice.
      if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
      if (e.type === 'keydown' && teclaTabuleiro(e)) e.preventDefault();
    } else if (e.target === campo && e.type === 'keydown' && e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return; // holding Enter must not confirm anything
      const v = campo.value; campo.value = '';
      Promise.resolve().then(() => comando(v)).catch(err => { console.error('[chess.com access]', err); falar(t().erro); });
    }
  }
  for (const tipo of ['keydown', 'keypress', 'keyup']) window.addEventListener(tipo, teclado, true);

  function vigiar() {
    if (!document.body) return;
    const g = permitido() ? G() : null;
    if (!g?.getFEN) { if (painel) { painel.remove(); painel = null; eraJogo = false; saudou = false; } return; }
    if (!painel || !painel.isConnected) { criar(); return; } // the live region must exist before speaking
    if (!saudou) { saudou = true; falar(fmt(t().pronto, VERSAO)); }
    const joga = jogando(g);
    // When the game ends the site clears the player's color; keep the last known one.
    const cor = g.getPlayingAs?.();
    if (cor) minhaCor = cor;
    if (minhaCor !== ultimaCorMontada) { ultimaCorMontada = minhaCor; virado = null; montar(); }
    if (joga && !eraJogo) {
      sans = (g.getHistorySANs() || []).slice();
      origem = null;
      log.replaceChildren();
      falar(`${fmt(t().inicio, oponente(), (minhaCor === 1 ? t().brancas : t().pretas).toLowerCase())}. ${situacao()}`);
      if (sans.length) falar(ultimo());
      if (cfg.foco === 'sim') campo.focus();
    } else if (joga || eraJogo) {
      const agora = (g.getHistorySANs() || []).slice();
      const igual = sans.every((x, i) => agora[i] === x);
      if (igual && agora.length > sans.length) {
        const linha = linhaAtual(g);
        for (let i = sans.length; i < agora.length; i++) {
          const meu = (i % 2 ? 2 : 1) === minhaCor;
          if (meu && cfg.meus === 'nao') continue;
          const item = linha[i]?.san === agora[i] ? linha[i] : i === agora.length - 1 ? g.getLastMove() : { san: agora[i] };
          falar(XA.falarLance(item, cfg));
        }
      } else if (!igual) { origem = null; falar(t().posMudou + ultimo()); }
      sans = agora;
      if (!joga) { origem = null; falar(resultado()); }
    }
    const escolhendo = noEscolher();
    if (escolhendo && !eraEscolha) { falarEscolha(); if (cfg.foco === 'sim') campo.focus(); }
    eraEscolha = escolhendo;
    const mudou = eraJogo !== joga;
    eraJogo = joga;
    const fen = g.getFEN();
    if (fen !== fenVisto || mudou || Date.now() - tResumo > 1000) {
      if (fen !== fenVisto || mudou) { fenVisto = fen; pintar(); }
      tResumo = Date.now(); resumo();
    }
  }
  setInterval(() => { try { vigiar(); } catch (e) { console.error('[chess.com access]', e); } }, 200);
})();
