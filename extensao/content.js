// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Lucas Nunes Costa
(function () {
  'use strict';
  if (window.__xaCarregado) return;
  window.__xaCarregado = true;
  const VERSAO = '0.5.1';
  const XA = window.XA, OPCOES = window.XAI.OPCOES, LINGUAS = window.XAI.T;
  // Puzzle Rush, Puzzle Battle and the free analysis board are deliberately left out.
  // Review pages are allowed only for games that have already ended.
  const emRevisao = () => /^\/([a-z]{2}(-[A-Z]{2})?\/)?analysis\/game\/(live|daily|computer)\/[\w-]+/.test(location.pathname);
  const revisaoLiberada = () => emRevisao() && ['1-0', '0-1', '1/2-1/2'].includes(document.querySelector('wc-chess-board')?.game?.getResult?.());
  const emProblema = () => /^\/([a-z]{2}(-[A-Z]{2})?\/)?puzzles\/(learning|rated)\b/.test(location.pathname);
  const emOnline = () => /^\/([a-z]{2}(-[A-Z]{2})?\/)?(play\/online|game)\b/.test(location.pathname);
  const permitido = () => revisaoLiberada() || emProblema() || emOnline() || /^\/([a-z]{2}(-[A-Z]{2})?\/)?play\/computer\b/.test(location.pathname);

  let cfg = null, vivas = [], vez = 0, fila = [], tFila = 0;
  let painel, campo, log, tab, tabela, partes = {}, botoes = {}, celulas = {};
  let casaFoco = 'e4', origem = null, virado = null, ocupado = false, desistir = 0;
  let sans = [], fenVisto = '', eraJogo = false, eraEscolha = false, trocando = false, tempoUsado = '', saudou = false, minhaCor = 0, ultimaCorMontada = 0;
  let P = { e: '', fen: '', base: 0, sans: [] }, eraProblema = false, tentandoDeNovo = false, pedindoEmpate = 0, eraSaguao = false, eraRevisao = false, passoAtual = 0;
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
    abortar: /^(abortar|abortar partida|cancelar partida|abort|abort game)$/i,
    cancelar: /^(cancelar|cancelar busca|cancelar b.squeda|cancel|cancel search)$/i,
    empate: /^(empate|propor empate|oferecer empate|pedir empate|tablas|ofrecer tablas|proponer tablas|draw|offer draw)$/i,
    aceitar: /^(aceitar|aceitar empate|aceptar|aceptar tablas|sim|s.|yes|accept|accept draw)$/i,
    recusar: /^(recusar|recusar empate|rechazar|rechazar tablas|n.o|no|decline|decline draw)$/i,
    mais: /^(mais controles|mais ritmos|m.s controles|m.s ritmos|more time)/i,
    // Puzzles.
    dica: /^(dica|pista|hint)$/i,
    dica2: /^(lance|jugada|movimiento|move)$/i,
    retry: /^(tentar novamente|reintentar|intentar de nuevo|int.ntalo de nuevo|retry|try again)$/i,
    solucao: /^(mostrar solu..o|ver solu..o|mostrar soluci.n|ver soluci.n|show solution|view solution)$/i,
    proximo: /^(pr.ximo problema|siguiente problema|next puzzle)$/i,
    // After an aborted game the site offers "New Game" instead of "New Bot".
    novo: /^((nova|novo|nueva|nuevo|new) \d.*|(novo|nuevo|new) (bot|oponente|rival|opponent)|new game|novo jogo|nova partida|nueva partida|nuevo juego)$/i
  };
  const botoesSite = () => [...document.querySelectorAll('button')].filter(b => visivel(b) && !painel?.contains(b));
  const achar = re => botoesSite().find(b => re.test(rotuloDe(b)));

  // The bot selection screen also reports "playing", with no moves, hence the extra checks.
  function jogando(g) {
    if (emRevisao()) return false;
    if (emProblema()) return estadoP(g) === 'jogar';
    if (emOnline()) return !!g && g.getMode?.().name === 'playing' && !!g.getPlayingAs?.() && !g.isGameOver();
    if (!g || g.getMode?.().name !== 'playing' || g.isGameOver() || noEscolher()) return false;
    if ((g.getHistorySANs() || []).length) return true;
    if (achar(RE.desistir)) return true;
    return !botoesSite().some(b => b.closest('#board-layout-sidebar') && /primary/.test(b.getAttribute('class') || ''));
  }
  // Game setup screen: bot, time and color are the site's own controls.
  const lateral = () => document.querySelector('#board-layout-sidebar');
  const noEscolher = () => !!lateral()?.querySelector('.play-side-selector-option') && !!lateral().querySelector('li.bot-component');
  const textoCoach = () => (lateral()?.querySelector('.rated-sidebar-coach .coach-feedback-detail-text')?.innerText || '').replace(/\s+/g, ' ').trim();
  // Rated puzzles may let the player move again right after a mistake.
  const podeRepetir = g => !!g && estadoP(g) === 'errado' && g.getMode?.().name === 'playing' && g.getTurn() === g.getPlayingAs?.();
  // The site judges the puzzle: red heading is wrong, green is solved, grey is not solved.
  function estadoP(g) {
    const cab = lateral()?.querySelector('.section-heading-component')?.getAttribute('class') || '';
    if (/section-heading-red/.test(cab)) return 'errado';
    if (/section-heading-green/.test(cab)) return 'certo';
    if (/section-heading-grey/.test(cab)) return 'nao';
    // Rated puzzles have no such heading: the coach's message tells the outcome.
    const coach = lateral()?.querySelector('.rated-sidebar-coach');
    if (coach) {
      const icone = [...coach.querySelectorAll('[class*="coach-feedback-detail-icon"]')].map(x => x.getAttribute('class')).join(' '), txt = textoCoach();
      const vivo = g?.getMode?.().name === 'playing' && !!g.getPlayingAs?.();
      if (/incorrect|wrong|fail|mistake/i.test(icone) || /incorret|incorrect|errad|wrong/i.test(txt)) return 'errado';
      if (vivo) return 'jogar';
      if (/correct|success|solved/i.test(icone) || /corret|correct|resolvid|resuelt|solved/i.test(txt)) return 'certo';
      return achar(RE.proximo) ? (achar(RE.solucao) ? 'errado' : 'nao') : 'fora';
    }
    if (!g || !/section-heading-(black|white)/.test(cab) || g.getMode?.().name !== 'playing' || !g.getPlayingAs?.()) return 'fora';
    return 'jogar';
  }
  const acabou = g => emProblema() ? ['certo', 'nao', 'errado'].includes(estadoP(g)) : !!g && (g.isGameOver() || (g.getResult?.() || '*') !== '*');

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
    return l.length ? (emProblema() ? XA.falarLance(l[l.length - 1], cfg) : numerado(l[l.length - 1], l.length - 1)) : t().comeco;
  }
  // During the game, always the last move played. Afterwards, the move being shown.
  function lanceDoL() {
    const g = G(), l = linhaAtual(g);
    return jogando(g) || g.isAtEndOfLine() ? g.getLastMove?.() : l[l.length - 1];
  }
  const ultimo = () => { const l = lanceDoL(); return l ? XA.falarLance(l, cfg) : t().comeco; };

  function situacao() {
    const g = G();
    if (emProblema()) {
      const e = estadoP(g);
      if (e === 'jogar') return g.getTurn() === g.getPlayingAs() ? t().suaVez : t().pEspere;
      return { certo: t().pResolvido, errado: t().pErrado, nao: t().pFeito }[e] || fmt(t().pTema, t().pTodos);
    }
    if (jogando(g)) return g.getTurn() === g.getPlayingAs() ? t().suaVez : t().vezDele;
    return acabou(g) ? resultado() : t().semPartida;
  }
  const resultado = () => ({ '1-0': t().fimB, '0-1': t().fimP, '1/2-1/2': t().fimE })[G()?.getResult?.()] || t().fimX;

  // Searches inside the player's own area: a selector list must not leak to the rest of the page.
  const areaTexto = (lado, seletor) => [...(document.getElementById('board-layout-player-' + lado)?.querySelectorAll(seletor) || [])].map(e => e.innerText.trim()).filter(Boolean)[0] || '';
  function relogios() {
    const ler = l => (areaTexto(l, '.move-time-content, [class*="clock-time"]').match(/\d+(:\d+)+([.,]\d)?/) || [''])[0];
    const eu = ler('bottom'), ele = ler('top');
    return eu || ele ? `${t().eu} ${eu || '-'}. ${t().ele} ${ele || '-'}` : t().semRelogio;
  }
  const oponente = () => `${areaTexto('top', '[class*="username"]') || t().desconhecido} ${rating('top')?.valor || ''}`.trim();
  const rating = l => XA.lerRating(areaTexto(l, '.rating-score-rating') || areaTexto(l, '[class*="user-rating"], [class*="rating"]'), areaTexto(l, '.rating-score-change'));
  function textoRatings() {
    const eu = rating('bottom'), ele = rating('top');
    return [eu && fmt(t().ratEu, XA.falarRating(eu, cfg)), ele && fmt(t().ratEle, XA.falarRating(ele, cfg))].filter(Boolean).join('. ') || t().ratSem;
  }
  // The site shows the change a moment after the game ends. Casual games have none.
  async function ratingDoFim() {
    if (!await esperarAte(() => rating('bottom')?.dif != null, 8000)) return;
    if (emOnline() && acabou(G())) falar(fmt(t().ratEu, XA.falarRating(rating('bottom'), cfg)));
  }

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
    if (emProblema()) h.forEach((_, i) => r.push(fala(i)));
    else for (let i = 0; i < h.length; i += 2) r.push(fala(i) + (h[i + 1] ? ', ' + fala(i + 1) : ''));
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

  const podeRepetirAqui = g => emProblema() && podeRepetir(g);
  function minhaVez(g) {
    if (podeRepetirAqui(g)) return true;
    if (emProblema() && estadoP(g) !== 'jogar') { falar(situacao()); return false; }
    if (acabou(g)) { falar(t().acabou); return false; }
    if (!jogando(g)) { falar(t().semPartida); return false; }
    if (!g.isAtEndOfLine()) { g.selectLineEnd(); pintar(); falar(t().revendo); return false; }
    if (g.getTurn() !== g.getPlayingAs()) { falar(t().naoVez); return false; }
    return true;
  }

  async function tentar(s) {
    const g = G();
    // After a wrong move, typing another one retries the puzzle, as on Lichess.
    if (emProblema() && estadoP(g) === 'errado' && !podeRepetir(g)) {
      tentandoDeNovo = true;
      try {
        const b = botaoRetry();
        if (!b) return falar(t().semBotao);
        b.click();
        if (!await esperarAte(() => prontoP(G()), 4000)) return falar(t().pEspere);
        await espera(200);
      } finally { tentandoDeNovo = false; }
    }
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

  async function esperarAte(f, ms) {
    for (let i = 0; i < ms / 100 && !f(); i++) await espera(100);
    return !!f();
  }
  // "rematch swap": plain "rematch" is the site's own button. This one swaps the colors, going through the setup screen,
  // and only starts after checking that bot, time and color are the expected ones.
  async function revanche() {
    if (!acabou(G())) return falar(situacao());
    if (emOnline()) return void clicarBotao(RE.revanche);
    if (!minhaCor) return falar(t().semBotao);
    const cor = minhaCor === 1 ? 2 : 0, bot = areaTexto('top', '[class*="username"]'), tempo = tempoUsado;
    trocando = true;
    try {
      if (!clicarBotao(RE.novo)) return;
      if (!await esperarAte(noEscolher, 5000)) return falar(t().semBotao);
      const li = () => lis().find(x => nomeBot(x) === bot);
      if (botAtual() !== bot && li()) { li().click(); await esperarAte(() => botAtual() === bot, 2000); }
      const marcado = () => texto1(botaoTempo().find(selecionado));
      if (tempo && marcado() !== tempo) { botaoTempo().find(b => texto1(b) === tempo)?.click(); await esperarAte(() => marcado() === tempo, 2000); }
      const lado = () => lateral().querySelectorAll('.play-side-selector-option')[cor];
      lado()?.click();
      await esperarAte(() => lado() && selecionado(lado()), 2000);
      if (!noEscolher()) return falar(t().semBotao);
      if (botAtual() !== bot || (tempo && marcado() !== tempo) || !selecionado(lado())) return falar(resumoEscolha());
      comecar();
    } finally { trocando = false; }
  }

  const primario = () => [...(lateral()?.querySelectorAll('button') || [])].filter(b => visivel(b) && /primary/.test(b.getAttribute('class') || '')).pop();
  const quedas = () => [...(lateral()?.querySelectorAll('button.cc-dropdown-button-component') || [])].filter(visivel);
  const noSaguao = g => emOnline() && !jogando(g) && !acabou(g) && quedas().length > 0 && !!primario();
  const ritmos = () => [...lateral().querySelectorAll('button')].filter(b => visivel(b) && !b.classList.contains('cc-dropdown-button-component') && XA.ehRitmo(texto1(b)));
  const chaveRating = () => lateral()?.querySelector('input[class*="cc-switch"]');
  async function abrirRitmos() {
    if (!ritmos().length) { quedas()[0]?.click(); await esperarAte(() => ritmos().length, 2000); }
    const mais = quedas().find(b => RE.mais.test(texto1(b)));
    if (mais) { const n = ritmos().length; mais.click(); if (!await esperarAte(() => ritmos().length > n, 700)) { mais.click(); await espera(300); } }
  }
  const textoRating = () => chaveRating() ? (chaveRating().checked ? t().oCom : t().oSem) : '';
  function lancar(rating = textoRating()) {
    const b = primario();
    if (!b) return falar(t().semBotao);
    falar(fmt(t().oLancado, [texto1(quedas()[0]), rating].filter(Boolean).join(', ')));
    b.click();
  }
  async function desafio(x) {
    await abrirRitmos();
    const alvo = () => ritmos().find(b => XA.ritmo(texto1(b)) === XA.ritmo(x));
    const opcoes = ritmos().map(texto1).join(', ');
    if (!x) return falar(fmt(t().tempos, opcoes));
    if (!XA.ritmo(x) || !alvo()) return falar(fmt(t().semTempo, opcoes));
    const rating = textoRating(); // the menu may close after the choice
    alvo().click();
    // Never sends a challenge with a time control other than the one asked for.
    if (!await esperarAte(() => XA.ritmo(texto1(quedas()[0])) === XA.ritmo(x), 2000)) return falar(t().oMarcado);
    lancar(rating);
  }
  async function marcarRating(quer) {
    await abrirRitmos();
    const k = chaveRating();
    if (!k) return falar(t().semBotao);
    if (k.checked !== quer) { k.click(); await esperarAte(() => chaveRating()?.checked === quer, 1500); }
    falar(textoSaguao());
  }
  const textoSaguao = () => fmt(t().oSaguao, [texto1(quedas()[0]), textoRating()].filter(Boolean).join(', '));
  async function empate() {
    if (!jogando(G())) return falar(situacao());
    if (Date.now() - pedindoEmpate > 10000) { pedindoEmpate = Date.now(); return falar(t().oEmpate); }
    pedindoEmpate = 0;
    if (!clicarBotao(RE.empate)) return;
    await espera(400);
    const sim = botoesSite().find(b => b.closest('#board-layout-sidebar') && /primary|danger/.test(b.getAttribute('class') || '') && (RE.empate.test(rotuloDe(b)) || /^(sim|s.|yes)$/i.test(rotuloDe(b))));
    if (sim) sim.click();
    falar(t().oEmpateOk);
  }
  // Returns true when the command was handled here.
  function comandoOnline(c, resto) {
    const g = G(), s = noSaguao(g);
    switch (c) {
      case 'time': if (s) desafio(resto); else falar(t().oSoSaguao); return true;
      case 'play': case 'start': if (s) lancar(); else falar(t().oSoSaguao); return true;
      case 'rated': case 'casual': if (s) marcarRating(c === 'rated'); else falar(t().oSoSaguao); return true;
      case 'cancel': if (!jogando(g) && clicarBotao(RE.cancelar)) falar(t().oCancelado); return true;
      case 'abort': if (clicarBotao(RE.abortar)) falar(t().oAborto); return true;
      case 'draw': empate(); return true;
      case 'accept': clicarBotao(RE.aceitar); return true;
      case 'decline': clicarBotao(RE.recusar); return true;
      case 'bot': case 'bots': case 'color': falar(t().semBotao); return true;
    }
    return false;
  }
  // Review: everything spoken here is the text the site itself shows.
  const comentario = () => (lateral()?.querySelector('.move-feedback-box-component')?.innerText || '').replace(/\s+/g, ' ').trim();
  function estatisticas() {
    const txt = lateral()?.innerText || '';
    const nomes = ['top', 'bottom'].map(l => areaTexto(l, '[class*="username"]')).filter(x => x && txt.includes(x)).sort((a, b) => txt.indexOf(a) - txt.indexOf(b));
    const notas = [...lateral().querySelectorAll('.review-rating-component')].map(e => e.innerText.trim()).slice(0, 2);
    if (nomes.length < 2 || notas.length < 2) return falar(t().rSem);
    falar(`${nomes[0]} ${notas[0]}. ${nomes[1]} ${notas[1]}`);
    for (const l of lateral().querySelectorAll('.tally-row-row')) {
      const nome = texto1(l), v = [...l.querySelectorAll('.tally-row-value')].map(e => e.innerText.trim());
      if (visivel(l) && nome && v.length === 2 && v[0] && v[1]) falar(`${nome}: ${v[0]}, ${v[1]}`);
    }
  }
  async function passo(qual) {
    const g = G(), antes = comentario(), n = linhaAtual(g).length, total = (g.getHistorySANs() || []).length;
    if (qual === 'prev' && n === 0) return falar(t().comeco);
    if (qual === 'next' && n >= total) return falar(t().fimLances);
    ({ prev: () => g.moveBackward(), next: () => g.moveForward(), first: () => g.selectLineStart(), end: () => g.selectLineEnd() })[qual]();
    const vez1 = ++passoAtual;
    await esperarAte(() => comentario() !== antes, 1800);
    if (vez1 !== passoAtual) return; // another step was asked meanwhile
    pintar(); resumo();
    const depois = comentario();
    falar([lanceAtual(), depois !== antes ? depois : ''].filter(Boolean).join('. '));
  }
  const botaoRetry = () => achar(RE.retry) || botoesSite().find(b => b.closest('#board-layout-sidebar') && /danger/.test(b.getAttribute('class') || ''));
  const prontoP = g => !!g && estadoP(g) === 'jogar' && g.getTurn() === g.getPlayingAs();
  function proximoProblema() {
    const b = achar(RE.proximo) || (estadoP(G()) === 'certo' && botoesSite().find(x => x.closest('#board-layout-sidebar') && /primary/.test(x.getAttribute('class') || '')));
    if (b) b.click(); else falar(t().semBotao);
  }
  async function dica() {
    const g = G();
    if (estadoP(g) !== 'jogar') return falar(situacao());
    const b = achar(RE.dica) || achar(RE.dica2);
    if (!b) return falar(t().pSemDica);
    b.click(); await espera(700);
    const m = g.getMarkings?.() || {};
    const setas = Object.keys(m.arrow || {}).map(k => (k.match(/[a-h][1-8]/g) || []).map(q => XA.casa(q, cfg)).join(' ')).filter(Boolean);
    const casas = Object.keys(m.square || {}).filter(q => /^[a-h][1-8]$/.test(q)).map(q => XA.rotuloCasa(q, XA.lerFen(g.getFEN())[q], cfg));
    falar(setas.length || casas.length ? fmt(t().pDica, (setas.length ? setas : casas).join(', ')) : t().pSemDica);
  }
  // Theme buttons read like "Fork 0%".
  const temas = () => [...(lateral()?.querySelectorAll('button') || [])].filter(b => visivel(b) && /\d+\s*%\s*$/.test(b.innerText));
  const nomeTema = b => b.innerText.replace(/\s+/g, ' ').replace(/\s*\d+\s*%\s*$/, '').trim();
  function escolherTema(x) {
    const bs = temas();
    if (!bs.length) return falar(situacao());
    if (!x) return falar(fmt(t().pTemas, bs.map(nomeTema).join(', ')));
    const i = XA.acharNome(x, bs.map(nomeTema));
    if (i < 0) return falar(t().pSemTema + x);
    bs[i].click();
    falar(fmt(t().pTema, nomeTema(bs[i])));
  }
  // Returns true when the command was handled here.
  function comandoProblema(c, resto) {
    const g = G(), e = estadoP(g);
    switch (c) {
      case 'hint': case 'dica': case 'pista': dica(); return true;
      case 'v': case 'solution':
        if (e === 'errado') clicarBotao(RE.solucao); else falar(e === 'jogar' ? t().pSemV : situacao());
        return true;
      case 'retry': { const b = e === 'jogar' ? null : botaoRetry(); if (b) b.click(); else falar(situacao()); return true; }
      case 'next': if (!['certo', 'errado', 'nao'].includes(e)) return false; proximoProblema(); return true;
      case 'theme': escolherTema(resto); return true;
      case 'play': case 'start': if (e === 'fora') comecar(); else falar(situacao()); return true;
      case 'takeback': case 'voltar': case 'deshacer': case 'resign': case 'desistir': case 'abandonar': case 'rematch': case 'revanche': case 'revancha':
      case 'new': case 'draw': case 'abort': case 'bot': case 'bots': case 'time': case 'color': case 'c': case 'clock': case 'o':
        falar(t().pNaoServe); return true;
    }
    return false;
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
    if (!s && pedindoEmpate && Date.now() - pedindoEmpate <= 10000) return empate();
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
    if (emRevisao()) {
      if (c === 'stats') return estatisticas();
      if (['prev', 'next', 'first', 'end'].includes(c)) return passo(c);
      if (c === 'play' || c === 'start') { const b = primario(); return b ? void b.click() : falar(t().semBotao); }
    } else if (c === 'stats') return falar(t().rSo);
    if (c !== 'draw') pedindoEmpate = 0;
    if (emOnline() && comandoOnline(c, s.slice(c0.length).trim())) return;
    if (emProblema()) {
      if (comandoProblema(c, s.slice(c0.length).trim())) return;
    } else if (['hint', 'dica', 'pista', 'v', 'solution', 'retry', 'theme'].includes(c)) return falar(t().pSo);
    if (['play', 'start', 'bot', 'bots', 'time', 'color'].includes(c)) {
      if (!noEscolher()) return falar(t().soEscolha);
      const arg = s.slice(c0.length).trim();
      if (c === 'time') return escolherTempo(arg);
      if (c === 'color') return escolherCor(arg);
      return c === 'bot' || c === 'bots' ? escolherBot(arg) : comecar();
    }
    if (['rematch', 'revanche', 'revancha'].includes(c) && a === 'swap' && resto === undefined) return revanche();
    if (so) switch (c) {
      case 'l': case 'last': return falar(ultimo());
      case 'c': case 'clock': return falar(relogios());
      case 'o': return falar(oponente());
      case 'rating': return falar(textoRatings());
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
    if (e.shiftKey && (kk === 'a' || kk === 'd')) { (emRevisao() ? passo : rever)(kk === 'a' ? 'prev' : 'next'); return true; }
    if (kk.length === 1 && 'kqrbnp'.includes(kk)) {
      const casas = XA.lerFen(fen), ordem = Object.keys(botoes).sort();
      if (e.shiftKey) ordem.reverse();
      const i = ordem.indexOf(q), alvo = ordem.slice(i + 1).concat(ordem.slice(0, i)).find(x => casas[x]?.t === kk);
      if (alvo) ir(alvo); else falar(t().nenhumaOutra);
      return true;
    }
    if (kk === 'm') {
      // The site does not list captures, so this is off against people.
      if (e.shiftKey && emOnline() && jogando(g)) { falar(t().semBotao); return true; }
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

  function falarInicioP(g) {
    const lado = minhaCor === 1 ? t().brancas : t().pretas, l = g.getLastMove?.();
    falar(l ? fmt(t().pInicio, lado, XA.falarLance(l, cfg)) : fmt(t().pInicio0, lado));
  }
  function vigiarProblema(g) {
    const e = estadoP(g), agora = (g.getHistorySANs() || []).slice();
    if (e !== 'jogar' && !P.e && e !== 'fora') { P.e = e; P.sans = agora; return; } // the page opened on a finished puzzle
    if (e === 'fora') {
      if (P.e !== 'fora' && temas().length) { falar(fmt(t().pTema, t().pTodos)); P.e = 'fora'; if (cfg.foco === 'sim') campo.focus(); }
      return;
    }
    if (e === 'jogar' && P.e !== 'jogar') {
      if (!prontoP(g)) return; // the opponent's first move is still being played
      const repetido = P.fen === g.getFEN();
      P = { e, fen: g.getFEN(), base: agora.length, sans: agora };
      origem = null;
      if (!repetido) { log.replaceChildren(); falarInicioP(g); if (cfg.foco === 'sim') campo.focus(); }
      else if (!tentandoDeNovo) falar(t().pDe);
      return;
    }
    // A new puzzle can also replace the current one without passing through another state.
    if (e === 'jogar' && !P.sans.every((x, i) => agora[i] === x)) { P.e = ''; return; }
    if (agora.length > P.sans.length && e !== 'nao' && P.sans.every((x, i) => agora[i] === x)) {
      const linha = linhaAtual(g), ultCor = g.getLastMove()?.color || 3 - g.getTurn();
      for (let i = P.sans.length; i < agora.length; i++) {
        const meu = ((agora.length - 1 - i) % 2 ? 3 - ultCor : ultCor) === minhaCor;
        if (!meu) falar(t().pCerto);
        if (!meu || cfg.meus === 'sim') falar(XA.falarLance(linha[i]?.san === agora[i] ? linha[i] : { san: agora[i] }, cfg));
      }
    }
    P.sans = agora;
    if (e !== P.e) {
      P.e = e; origem = null;
      if (e !== 'jogar' && textoCoach()) falar(textoCoach());
      if (e === 'certo') falar(t().pResolvido);
      if (e === 'errado') falar(t().pErrado);
      if (e === 'nao') setTimeout(() => {
        if (estadoP(G()) !== 'nao') return;
        const sol = (G().getHistorySANs() || []).slice(P.base).map(x => XA.falarLance({ san: x }, cfg)).join(', ');
        falar(fmt(t().pNao, sol || '-'));
      }, 600);
    }
  }

  function vigiar() {
    if (!document.body) return;
    const g = permitido() ? G() : null;
    if (!g?.getFEN) { if (painel) { painel.remove(); painel = null; eraJogo = false; saudou = false; } return; }
    if (!painel || !painel.isConnected) { criar(); return; } // the live region must exist before speaking
    if (!saudou) { saudou = true; falar(fmt(t().pronto, VERSAO)); }
    if (emProblema() !== eraProblema) { eraProblema = emProblema(); eraJogo = eraEscolha = false; origem = null; P = { e: '', fen: '', base: 0, sans: [] }; }
    const joga = !emProblema() && jogando(g);
    // When the game ends the site clears the player's color; keep the last known one.
    const cor = g.getPlayingAs?.();
    if (cor) minhaCor = cor;
    if (minhaCor !== ultimaCorMontada) { ultimaCorMontada = minhaCor; virado = null; montar(); }
    if (emRevisao() && !eraRevisao) { falar(fmt(t().rInicio, resultado())); if (cfg.foco === 'sim') campo.focus(); }
    eraRevisao = emRevisao();
    const saguao = noSaguao(g);
    if (saguao && !eraSaguao) { falar(textoSaguao()); if (cfg.foco === 'sim') campo.focus(); }
    eraSaguao = saguao;
    if (emProblema()) vigiarProblema(g);
    else if (joga && !eraJogo) {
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
      if (!joga) { origem = null; falar(resultado()); if (emOnline()) ratingDoFim(); }
    }
    const escolhendo = !emProblema() && noEscolher();
    if (escolhendo) tempoUsado = texto1(botaoTempo().find(selecionado)) || tempoUsado;
    if (escolhendo && !eraEscolha && !trocando) { falarEscolha(); if (cfg.foco === 'sim') campo.focus(); }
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
