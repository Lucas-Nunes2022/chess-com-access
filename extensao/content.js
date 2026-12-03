// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Lucas Nunes Costa
(function () {
  'use strict';
  if (window.__xaCarregado) return;
  window.__xaCarregado = true;
  const VERSAO = '0.12.6';
  const XA = window.XA, OPCOES = window.XAI.OPCOES, LINGUAS = window.XAI.T;
  // Review pages are allowed only for games that have already ended. No analysis of any kind is
  // available while the player has a game in progress in any tab of this browser (see the lock below).
  const semLingua = () => location.pathname.replace(/^\/[a-z]{2}(-[A-Z]{2})?(?=\/)/, '');
  const emLivre = () => /^\/analysis\/?$/.test(semLingua());
  const emCorrida = () => /^\/puzzles\/(rush|battle)\b/.test(semLingua());
  // On a tournament's address the site can also show the lobby, in another tab of its side panel.
  const emArena = () => !!document.querySelector('#board-layout-sidebar .arena-header-component') || (/^\/play\/(arena|tournament)\//.test(semLingua()) && !document.querySelector('#board-layout-sidebar button.cc-dropdown-button-component'));
  const abaSite = re => [...document.querySelectorAll('#board-layout-sidebar .tabs-tab, #board-layout-sidebar [role="tab"]')].find(e => e.offsetWidth && re.test(e.innerText.replace(/\s+/g, ' ').trim()));
  const abaNova = () => abaSite(/^(nova partida|nueva partida|new game)$/i);
  // The close button is inside the tab, and so is the question the site asks before leaving an arena: only the label's own text is the name.
  const nomeAba = e => [...(e.querySelector('.tabs-label')?.childNodes || [])].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim() || [...e.childNodes].filter(n => !n.classList?.contains('tabs-close')).map(n => n.innerText ?? n.textContent).join(' ').replace(/\s+/g, ' ').trim();
  const abaEvento = () => [...document.querySelectorAll('#board-layout-sidebar .tabs-tab')].find(e => e.offsetWidth && e.querySelector('.tabs-close') && !/^(an.lise|an.lisis|analysis|revis|review|partida$|game$)/i.test(nomeAba(e)));
  // My tournaments, and the site's lists of upcoming and finished ones (/tournament/upcoming/arena).
  const emTorneios = () => /^\/(tournaments(\/|$)|tournament\/(upcoming|live)\/)/.test(semLingua());
  const emRevisao = () => emLivre() || /^\/([a-z]{2}(-[A-Z]{2})?\/)?analysis\/game\/(live|daily|computer)\/[\w-]+/.test(location.pathname);
  const emAnalise = () => emLivre() || emRevisao() && (/\/analysis\/?$/.test(location.pathname) || (!!document.querySelector('.engine-lines-with-options-component') && !document.querySelector('.move-feedback-box-component')));
  const revisaoLiberada = () => emRevisao() && !jogoAberto && (emLivre() || ['1-0', '0-1', '1/2-1/2'].includes(document.querySelector('wc-chess-board')?.game?.getResult?.()));
  const emProblema = () => /^\/([a-z]{2}(-[A-Z]{2})?\/)?puzzles\/(learning|rated)\b/.test(location.pathname);
  // A game may also start on the page a shared link leads to.
  function jogoNoLink() {
    if (!XA.podeTerJogo(location.pathname)) return false;
    const g = document.querySelector('wc-chess-board')?.game;
    return g?.getMode?.().name === 'playing' && !!g.getPlayingAs?.() && !!document.getElementById('board-layout-player-bottom');
  }
  const emEvento = () => !!XA.partidaEvento(location.pathname);
  const emEventos = () => /^\/(events|watch)(\/|$)/.test(semLingua()) && !emEvento();
  const emOnline = () => (jogoLink && jogoLink === location.pathname) || /^\/([a-z]{2}(-[A-Z]{2})?\/)?(play\/(online|arena|tournament)|game|live\/game)\b/.test(location.pathname);
  // Also when a game page has no board yet (accepting a challenge, for instance).
  const emMenu = () => (XA.ehMenu(location.pathname) && !(jogoLink && jogoLink === location.pathname)) || semTabuleiro || (emRevisao() && jogoAberto && travaVista);
  // Lock: a tab with a game in progress holds a browser lock, released by itself if the tab closes.
  // Unknown counts as locked.
  let jogoLink = '', semTabuleiro = false, semTabDesde = 0;
  let jogoAberto = true, travaVista = false, soltarTrava = null, pedindoTrava = false;
  function segurarTrava(sim) {
    if (sim && !soltarTrava && !pedindoTrava) {
      pedindoTrava = true;
      navigator.locks?.request('xa-jogo', { mode: 'shared' }, () => new Promise(r => { soltarTrava = r; pedindoTrava = false; })).catch(() => { pedindoTrava = false; });
    } else if (!sim && soltarTrava) { soltarTrava(); soltarTrava = null; }
  }
  async function verTrava() {
    try { const q = await navigator.locks.query(); jogoAberto = (q.held || []).some(l => l.name === 'xa-jogo'); } catch { jogoAberto = !!navigator.locks; }
    travaVista = true;
  }
  const permitido = () => emEvento() || emCorrida() || revisaoLiberada() || emProblema() || emOnline() || /^\/([a-z]{2}(-[A-Z]{2})?\/)?play\/computer\b/.test(location.pathname);

  let cfg = null, vivas = [], vez = 0, fila = [], tFila = 0;
  let painel, campo, log, tab, tabela, partes = {}, botoes = {}, celulas = {};
  let casaFoco = 'e4', origem = null, virado = null, ocupado = false, desistir = 0;
  let sans = [], fenVisto = '', eraJogo = false, eraEscolha = false, trocando = false, tempoUsado = '', saudou = false, minhaCor = 0, ultimaCorMontada = 0;
  let P = { e: '', fen: '', base: 0, sans: [] }, eraProblema = false, tentandoDeNovo = false, pedindoEmpate = 0, eraSaguao = false, eraRevisao = '', passoAtual = 0, premove = null, sujeira = null, paginaVista = '', pedido = '', tTrava = 0, K = { fase: '', certos: 0, erros: 0, sans: [], chave: '' }, focoNoCampo = false, perdeuEm = 0, tAvisos = 0, avisosVistos = [], ultimoAviso = 0, ultimoPedido = 0, avisosFalados = new Map(), saindo = 0, pendente = { chave: '', em: 0 }, eraArena = '', tArena = 0, A = { onde: '', n: 0 }, querSaguao = null, querRevisao = null, lancando = false, botoesListados = [], ratingInicial = 0, eraPers = false, areaVista = '', partida = [], classes = [];
  let varre = { chave: '', i: -1 }, tRever = 0, tResumo = 0, linkAberto = 0, propostasVistas = [];

  const t = () => XA.tx(cfg);
  const fmt = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]);
  const board = () => document.querySelector('wc-chess-board');
  const G = () => board()?.game;
  // Whose turn it is: the position itself is the authority; the site's own flag may lag behind it.
  const vezDe = g => { const v = (g?.getFEN?.() || '').split(' ')[1]; return v === 'w' ? 1 : v === 'b' ? 2 : g?.getTurn?.(); };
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
    irAnalise: /^(ir para a an.lise|ir al an.lisis|go to analysis|analysis|an.lise)$/i,
    irRevisao: /^(revis.o da partida|revisar|revisi.n de la partida|game review|review)$/i,
    proximo: /^(pr.ximo problema|siguiente problema|next puzzle)$/i,
    // After an aborted game the site offers "New Game" instead of "New Bot".
    novo: /^((nova|novo|nueva|nuevo|new) \d.*|(novo|nuevo|new) (bot|oponente|rival|opponent)|new game|novo jogo|nova partida|nueva partida|nuevo juego)$/i
  };
  const botoesSite = () => [...document.querySelectorAll('button')].filter(b => visivel(b) && !painel?.contains(b));
  const achar = re => botoesSite().find(b => re.test(rotuloDe(b)));

  // The bot selection screen also reports "playing", with no moves, hence the extra checks.
  // Somebody else's game, in a broadcast or through its address.
  const assistindo = g => !!g && (emEvento() || emOnline()) && /observing/.test(g.getMode?.().name || '') && !g.getPlayingAs?.() && (g.getResult?.() || '*') === '*' && !noSaguao(g) && !emArena() && (emEvento() || /\/game\//.test(location.pathname));
  function jogando(g) {
    if (emEvento()) return false;
    if (emCorrida()) return !!g && g.getMode?.().name === 'playing' && !!g.getPlayingAs?.();
    if (emRevisao()) return false;
    if (emProblema()) return estadoP(g) === 'jogar';
    // The result may arrive a moment before the mode changes.
    if (emOnline()) return !!g && g.getMode?.().name === 'playing' && !!g.getPlayingAs?.() && !g.isGameOver() && (g.getResult?.() || '*') === '*';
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
  const podeRepetir = g => !!g && estadoP(g) === 'errado' && g.getMode?.().name === 'playing' && vezDe(g) === g.getPlayingAs?.();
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
    if (!g || !/section-heading-(black|white|lightGrey)/.test(cab) || g.getMode?.().name !== 'playing' || !g.getPlayingAs?.()) return 'fora';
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
  // Announcements rotate among six regions, each cleared after a second: repeated text is read,
  // and fast announcements do not erase one another before the screen reader gets them.
  function falar(s) {
    if (!log || !s) return;
    log.append(el('div', { textContent: s }));
    while (log.childElementCount > 30) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    fila.push(s);
    if (!tFila) tFila = setTimeout(anunciar, 40);
  }
  function anunciar() {
    tFila = 0;
    if (!painel || !fila.length) { fila = []; return; }
    vez = (vez + 1) % vivas.length;
    const v = vivas[vez], texto = fila.join('. ');
    fila = [];
    v.textContent = texto;
    v.dataset.n = String(+(v.dataset.n || 0) + 1);
    const n = v.dataset.n;
    setTimeout(() => { if (v.dataset.n === n) v.textContent = ''; }, 1000);
  }

  function criar() {
    if (!cfg) carregarCfg();
    const h = (n, s) => el('h' + n, { textContent: s });
    const antigo = painel, texto = campo?.value || '';
    log = el('div', { id: 'xa-log' });
    vivas = [0, 1, 2, 3, 4, 5].map(() => {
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
    if (emMenu()) {
      painel = el('section', { id: 'xa-painel', className: 'menu', lang: cfg.lingua },
        h(2, t().titulo), el('label', { htmlFor: 'xa-campo', textContent: t().menuCampo + ' ' }), campo,
        h(3, t().estado), partes.estado, h(3, t().mensagens), log, h(3, t().config), partes.config,
        partes.ajudaT = el('h3', { id: 'xa-ajuda', tabIndex: -1 }), partes.ajuda = el('div', {}), ...vivas);
      painel.setAttribute('aria-label', t().titulo);
      if (antigo?.isConnected) antigo.replaceWith(painel); else document.body.prepend(painel);
      por(partes.estado, nomePagina()); mostrarAjuda(area());
      voltarFoco(texto);
      continuarLista();
      return;
    }
    painel = el('section', { id: 'xa-painel', lang: cfg.lingua },
      h(2, t().titulo), el('label', { htmlFor: 'xa-campo', textContent: t().campo + ' ' }), campo,
      h(3, t().estado), partes.estado,
      // Last move and clocks: with no game they would only repeat the status, so they hide with the board.
      partes.jogoTopo = el('div', {}, h(3, t().ultimo), partes.ultimo, h(3, t().relogios), partes.relogios),
      // Pieces, boards and moves: hidden while there is no game, in the lobby or waiting for a pairing.
      partes.jogo = el('div', {}, h(3, t().pecasT), h(4, t().brancas), partes.w, h(4, t().pretas), partes.b,
        h(3, t().tabela), tabela, h(3, t().lances), partes.lances,
        h(3, t().interativo), tab),
      h(3, t().mensagens), log,
      h(3, t().config), partes.config,
      partes.ajudaT = el('h3', { id: 'xa-ajuda', tabIndex: -1 }), partes.ajuda = el('div', {}), ...vivas);
    areaVista = '';
    painel.setAttribute('aria-label', t().titulo);
    if (antigo?.isConnected) antigo.replaceWith(painel); else document.body.prepend(painel);
    montar(); resumo();
    voltarFoco(texto);
  }
  // The player was typing: keep the focus and the text when the panel is rebuilt.
  function voltarFoco(texto) {
    if (texto) campo.value = texto;
    let pedidoFoco = false;
    try { pedidoFoco = Date.now() - (+sessionStorage.getItem('xa-foco') || 0) < 20000; sessionStorage.removeItem('xa-foco'); } catch { /* no storage: nothing to restore */ }
    if (focoNoCampo || pedidoFoco) campo.focus();
  }

  // Two boards: the table, to read in browse mode, and the interactive one, with its own keys.
  function montar() {
    // After reloading a finished game the site no longer tells the player's color: follow its board.
    const inv = virado !== null ? virado : minhaCor ? minhaCor === 2 : !!G()?.getOptions?.().flipped;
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
    return jogando(g) || assistindo(g) || g.isAtEndOfLine() ? g.getLastMove?.() : l[l.length - 1];
  }
  const ultimo = () => { const l = lanceDoL(); return l ? XA.falarLance(l, cfg) : semJogo() || t().comeco; };
  // In the tournament, before the site pairs the player, the board shows a game that has not started.
  // Lobby, search, tournament between games: the board is only a placeholder. What to say instead of its move and clocks.
  function semJogo() {
    const g = G();
    if (!g || jogando(g) || acabou(g) || (g.getHistorySANs?.() || []).length) return '';
    const a = area();
    if (a === 'arena') return esperaArena();
    return a === 'busca' ? t().locais.busca : ['saguao', 'escolha', 'fora'].includes(a) ? t().semPartida : '';
  }
  const semLanceArena = () => { const g = G(); return emArena() && !jogando(g) && !acabou(g) && !(g?.getHistorySANs?.() || []).length; };
  // While the site looks for an opponent its button says Cancel; out of the queue it says Next game.
  const esperaArena = () => botaoArena(RE_PROX) ? t().arParado : !botaoArena(RE_ENTRAR) && (minhaLinha() || botaoArena(RE_SAIR)) ? t().arAguarda : t().semPartida;

  function situacao() {
    const g = G();
    if (assistindo(g)) return fmt(t().asVez, (vezDe(g) === 1 ? t().brancas : t().pretas).toLowerCase());
    if (emCorrida()) return jogando(g) && vezDe(g) === g.getPlayingAs() ? fmt(t().cVez, g.getPlayingAs() === 1 ? t().brancas : t().pretas) : textoPontos();
    if (emProblema()) {
      const e = estadoP(g);
      if (e === 'jogar') return vezDe(g) === g.getPlayingAs() ? t().suaVez : t().pEspere;
      return { certo: t().pResolvido, errado: t().pErrado, nao: t().pFeito }[e] || fmt(t().pTema, t().pTodos);
    }
    if (jogando(g)) return vezDe(g) === g.getPlayingAs() ? t().suaVez : t().vezDele;
    if (semLanceArena()) return esperaArena();
    return acabou(g) ? resultado() : t().semPartida;
  }
  const resultado = () => ({ '1-0': t().fimB, '0-1': t().fimP, '1/2-1/2': t().fimE })[G()?.getResult?.()] || t().fimX;

  // Searches inside the player's own area: a selector list must not leak to the rest of the page.
  const areaTexto = (lado, seletor) => [...(document.getElementById('board-layout-player-' + lado)?.querySelectorAll(seletor) || [])].map(e => e.innerText.trim()).filter(Boolean)[0] || '';
  // While watching there is no "you": White and Black, by name.
  // A finished game the player did not take part in: a broadcast, or a link to somebody else's game.
  function terminadaDeOutros(g) {
    if (!g || assistindo(g) || (g.getResult?.() || '*') === '*' || emRevisao() || emProblema() || emCorrida()) return false;
    if (emEvento()) return true;
    if (!emOnline() || !/\/game\//.test(location.pathname) || minhaCor) return false;
    const eu = meuNome(), nomes = ['top', 'bottom'].map(l => areaTexto(l, '[class*="username"]').toLowerCase());
    return !!eu && nomes.every(Boolean) && !nomes.includes(eu);
  }
  const ladoDe = cor => (cor === 'w') === !G()?.getOptions?.().flipped ? 'bottom' : 'top';
  const nomeDe = cor => areaTexto(ladoDe(cor), '.player-name-name') || areaTexto(ladoDe(cor), '[class*="username"]') || (cor === 'w' ? t().brancas : t().pretas);
  const relogioDe = cor => (areaTexto(ladoDe(cor), '.clock-value, .move-time-content, [class*="clock-time"]').match(/\d+(:\d+)+([.,]\d)?/) || ['-'])[0];
  function relogios() {
    const sem = semJogo(); if (sem) return sem;
    if (assistindo(G()) || terminadaDeOutros(G())) return ['w', 'b'].map(k => fmt(t().asClk, nomeDe(k), relogioDe(k))).join('. ');
    const ler = l => (areaTexto(l, '.move-time-content, [class*="clock-time"]').match(/\d+(:\d+)+([.,]\d)?/) || [''])[0];
    const eu = ler('bottom'), ele = ler('top');
    return eu || ele ? `${t().eu} ${eu || '-'}. ${t().ele} ${ele || '-'}` : t().semRelogio;
  }
  const oponente = () => [`${areaTexto('top', '[class*="username"]') || t().desconhecido} ${rating('top')?.valor || ''}`.trim(), paisDe('top')].filter(Boolean).join(', ');
  // The site shows the country only as a flag: its tooltip, or the code in its class (country-tr), named in the panel's language.
  function paisDe(lado) {
    const f = document.getElementById('board-layout-player-' + lado)?.querySelector('[class*="country-flag"]');
    if (!f) return '';
    const dica = f.getAttribute('v-tooltip') || f.getAttribute('title') || f.getAttribute('aria-label');
    if (dica) return dica.trim();
    const cod = ([...f.classList].find(c => /^country-[a-z]{2}$/.test(c)) || '').slice(8).toUpperCase();
    try { const n = cod && new Intl.DisplayNames([cfg.lingua], { type: 'region' }).of(cod); return n && n !== cod ? n : ''; } catch { return ''; }
  }
  const nomeProvisorio = () => /^(advers.rio|oponente|rival|opponent|)$/i.test(areaTexto('top', '[class*="username"]'));
  const rating = l => XA.lerRating(areaTexto(l, '.rating-score-rating') || areaTexto(l, '[class*="user-rating"], [class*="rating"]'), areaTexto(l, '.rating-score-change'));
  function textoRatings() {
    const eu = rating('bottom'), ele = rating('top');
    return [eu && fmt(t().ratEu, XA.falarRating(eu, cfg)), ele && fmt(t().ratEle, XA.falarRating(ele, cfg))].filter(Boolean).join('. ') || t().ratSem;
  }
  // How it ended ("X won by resignation"), in the site's own words, when it comes with the game.
  async function motivoDoFim() {
    const motivo = () => (G()?.getHeaders?.()?.Termination || '').trim();
    if (await esperarAte(() => XA.motivoValido(motivo()), 3000) && acabou(G())) falar(motivo());
  }
  // What the site's coach wrote. Only after the game: nothing it says is read while playing.
  function textoTreinador() {
    const es = [...document.querySelectorAll('[class*="coach-speech-message"], [class*="bot-speech-content-component"], [class*="speech-content-botMessage"], [class*="coach-feedback-detail-text"]')].filter(e => visivel(e) && !painel?.contains(e));
    const ts = es.map(e => e.innerText.replace(/\s+/g, ' ').trim()).filter(x => x && x.length < 500);
    // Nested elements repeat the same text.
    return [...new Set(ts)].filter((x, i, a) => !a.some((y, j) => j !== i && y.length > x.length && y.includes(x))).join('. ');
  }
  async function treinadorNoFim() {
    const antes = textoTreinador();
    if (!await esperarAte(() => textoTreinador() && textoTreinador() !== antes, 5000)) return;
    // The site types the text out: wait until it stops growing.
    let ult = '', desde = Date.now();
    await esperarAte(() => { const x = textoTreinador(); if (x !== ult) { ult = x; desde = Date.now(); } return Date.now() - desde > 900; }, 10000);
    if (ult && ult === textoTreinador() && acabou(G()) && !emRevisao()) falar(fmt(t().coachDiz, ult));
  }
  // The site shows the change a moment after the game ends. Casual games have none.
  async function ratingDoFim() {
    const inicial = ratingInicial;
    if (!await esperarAte(() => rating('bottom')?.dif != null, 8000)) return;
    // The change shows up before the number is updated: wait for the new number.
    await esperarAte(() => { const r = rating('bottom'); return r && inicial && r.valor === inicial + r.dif; }, inicial ? 3000 : 1200);
    if (emOnline() && acabou(G())) falar(textoRatings());
  }

  // Reading sections. Only touches what changed in the DOM, so browse mode is not disturbed.
  function resumo() {
    const g = G(); if (!g || !painel) return;
    const lista = (ul, itens) => {
      if (ul.dataset.v === itens.join('|') && ul.childElementCount) return;
      ul.dataset.v = itens.join('|');
      ul.replaceChildren(...itens.map(x => el('li', { textContent: x })));
    };
    if (area() !== areaVista) mostrarAjuda(area());
    por(partes.estado, textoEstado()); por(partes.ultimo, ultimo()); por(partes.relogios, relogios());
    const vazio = !!semJogo();
    for (const d of [partes.jogo, partes.jogoTopo]) if (d && d.hidden !== vazio) d.hidden = vazio;
    for (const k of ['w', 'b']) lista(partes[k], XA.pecasDaCor(g.getFEN(), k, cfg));
    const h = (g.getHistorySANs() || []).slice(), r = [];
    const linha = g.isAtEndOfLine() ? linhaAtual(g) : [];
    if (emRevisao()) lerClasses();
    const marcada = emRevisao() && h.length === partida.length;
    const fala = i => XA.falarLance(linha[i]?.san === h[i] ? linha[i] : { san: h[i] }, cfg) + (marcada && nomeClasse(i) ? ': ' + nomeClasse(i) : '');
    if (emProblema()) h.forEach((_, i) => r.push(fala(i)));
    else for (let i = 0; i < h.length; i += 2) r.push(fala(i) + (h[i + 1] ? ', ' + fala(i + 1) : ''));
    lista(partes.lances, r.length ? r : [t().semLances]);
  }

  // Status section: the place first, then what is going on there.
  function textoEstado() {
    const a = area(), local = t().locais[a];
    if (a === 'saguao') return [personalizado() ? t().locais.person : local, textoDesafio()].filter(Boolean).join('. ');
    if (a === 'escolha') { const tempo = texto1(botaoTempo().find(selecionado)); return [local, botAtual(), tempo].filter(Boolean).join('. '); }
    if (a === 'online' || a === 'bot') return `${local}, ${oponente()}. ${situacao()}`;
    if (a === 'assistida') return `${local}: ${nomeDe('w')}, ${nomeDe('b')}. ${resultado()}`;
    if (a === 'assistir') return `${local}: ${nomeDe('w')}, ${nomeDe('b')}. ${situacao()}`;
    if (a === 'arena') return [local, textoArena()].filter(Boolean).join('. ');
    if (a === 'livre' || a === 'corridaInicio') return local;
    if (a === 'corrida') return `${local}. ${textoPontos()}`;
    if (a === 'busca') return pedido ? `${local}. ${pedido}` : local;
    return a === 'fora' || a === 'tema' ? local : `${local}. ${situacao()}`;
  }
  // Where the player is now: decides what the help shows.
  const paginaConhecida = c => /^\/(home|play|puzzles|friends|settings(\/.*)?|events(\/.*)?|messages(\/.*)?|member\/[^/]+(\/.*)?|stats(\/.*)?|games\/archive(\/.*)?|tournaments(\/.*)?|tournament\/.+)?\/?$/.test(c.replace(/^\/[a-z]{2}(-[A-Z]{2})?(?=\/|$)/, '') || '/');
  function nomePagina() {
    const c = location.pathname, x = t().paginas;
    if (emRevisao()) return t().aBloq;
    if (semTabuleiro || (XA.ehMenu(c) && !paginaConhecida(c))) return document.title.replace(/\s*[-|–]\s*Chess\.com.*$/i, '').trim().slice(0, 80) || c;
    const nome = /\/events/.test(c) ? x.events : /\/tournament/.test(c) ? x.tournaments : /\/member\//.test(c) ? x.profile : /\/stats/.test(c) ? x.statistics : /\/settings/.test(c) ? x.settings : /\/friends/.test(c) ? x.friends : /\/messages/.test(c) ? x.messages : /\/archive/.test(c) ? x.archive : /\/puzzles/.test(c) ? t().navProblemas : /\/play/.test(c) ? t().locais.menu : x.home;
    return nome[0].toUpperCase() + nome.slice(1);
  }
  function area() {
    if (emMenu() && emEventos()) return 'eventos';
    if (emMenu()) return emTorneios() ? 'torneios' : 'menu';
    if (emCorrida()) return jogando(g) || corridaRodando() ? 'corrida' : 'corridaInicio';
    const g = G();
    if (!g) return 'fora';
    if (emLivre()) return 'livre';
    if (emRevisao()) return emAnalise() ? 'analise' : 'revisao';
    if (emProblema()) return estadoP(g) === 'fora' ? 'tema' : 'problema';
    if (jogando(g)) return emOnline() ? 'online' : 'bot';
    if (assistindo(g)) return 'assistir';
    if (terminadaDeOutros(g)) return 'assistida';
    if (emArena()) return 'arena';
    if (!emOnline() && noEscolher()) return 'escolha';
    if (noSaguao(g)) return 'saguao';
    if (emOnline() && achar(RE.cancelar)) return 'busca';
    return acabou(g) ? 'fim' : 'fora';
  }
  function mostrarAjuda(a) {
    if (a !== 'tudo') areaVista = a;
    por(partes.ajudaT, fmt(t().ajudaDe, t().areas[a]));
    partes.ajuda.replaceChildren(...XA.ajuda(a, cfg).map(x => el('p', { textContent: x })));
  }

  const ir = q => { if (partes.jogo?.hidden) return falar(semJogo() || t().semPartida); if (botoes[q]) botoes[q].focus(); };

  function ponteiro(alvo, tipo, x, y) {
    alvo.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons: tipo === 'pointerup' ? 0 : 1, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
  }
  function clicarCasa(q) {
    const b = board(), r = b.getBoundingClientRect(), inv = !!b.game.getOptions().flipped;
    const f = XA.COLUNAS.indexOf(q[0]), n = +q[1];
    const x = r.left + ((inv ? 7 - f : f) + .5) * r.width / 8, y = r.top + ((inv ? n - 1 : 8 - n) + .5) * r.height / 8;
    ponteiro(b, 'pointerdown', x, y); ponteiro(b, 'pointerup', x, y);
  }

  async function jogar(l, livre = false) {
    const g = G();
    if (ocupado) return falar(t().aguarde);
    if (!permitido() || (!livre && !minhaVez(g))) return;
    if (l.promotion && l.promotion !== 'q' && g.getOptions().autoPromote) return falar(t().autoPromo);
    ocupado = true;
    try {
      // Something may be left from a premove that was not confirmed: clean it before playing.
      if (emOnline() && (sujeira || premove)) { await limparSite(g); premove = null; if (!minhaVez(g)) return; }
      const antes = g.getFEN(), cor = vezDe(g) === 1 ? 'w' : 'b';
      // Second try only if nothing happened: a piece left selected makes the first click deselect it.
      for (let vez1 = 0; vez1 < 2 && g.getFEN() === antes; vez1++) {
        if (vez1) {
          if (emOnline() || !livre) { sujeira = l.from; await limparSite(g); }
          if (g.getFEN() !== antes) break;
        }
        clicarCasa(l.from); await espera(60);
        if (g.getFEN() !== antes) break;
        clicarCasa(l.to);
        for (let i = 0; i < (vez1 || l.promotion ? 40 : 12) && g.getFEN() === antes; i++) {
          await espera(50);
          const p = l.promotion && g.getFEN() === antes && document.querySelector(`.promotion-piece.${cor}${l.promotion}`);
          if (p) {
            const r = p.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
            ponteiro(p, 'pointerdown', x, y); ponteiro(p, 'pointerup', x, y);
            await espera(200);
            if (g.getFEN() === antes && p.isConnected) { p.click(); await espera(200); }
          }
        }
        // A promotion menu may be open: a second try could pick another piece.
        if (l.promotion) break;
      }
      if (g.getFEN() === antes) falar(t().naoAceito);
      else {
        origem = null;
        if (livre) { const x = linhaAtual(g); falar(x.length ? XA.falarLance(x[x.length - 1], cfg) : t().comeco); resumo(); }
      }
    } finally { ocupado = false; pintar(); }
  }

  // Puzzle Rush and Battle: the site counts right and wrong answers with icons. No hints, no solutions.
  const marcas = tipo => lateral()?.querySelectorAll(`.streak-indicator-${tipo}`).length || 0;
  const pontos = () => (lateral()?.querySelector('.sidebar-play-solved')?.innerText || '').trim().replace(/^-+$/, '0') || String(marcas('correct'));
  const corridaRodando = () => !!lateral()?.querySelector('.sidebar-play-component') && !botoesSite().some(b => b.closest('#board-layout-sidebar') && /primary/.test(b.getAttribute('class') || ''));
  const textoErros = () => fmt(t().cErros, marcas('incorrect'));
  const textoPontos = () => fmt(t().cPontos, pontos(), textoErros());
  const nomeCorrida = () => /battle/.test(semLingua()) ? t().paginas.battle : t().locais.corrida;
  function vigiarCorrida(g) {
    const roda = corridaRodando(), joga = jogando(g);
    if (!roda && !joga) {
      if (K.fase === 'joga') falar(fmt(t().cFim, pontos(), textoErros()));
      if (K.fase !== 'fora') {
        if (K.fase !== 'joga') falar(fmt(t().cInicio, nomeCorrida(), /battle/.test(semLingua()) ? 'play' : 'rush 3, rush 5, rush survival'));
        if (cfg.foco === 'sim') campo.focus();
      }
      K = { fase: 'fora', certos: 0, erros: 0, sans: [], chave: '' };
      return;
    }
    if (K.fase !== 'joga') { K = { fase: 'joga', certos: marcas('correct'), erros: marcas('incorrect'), sans: [], chave: '' }; origem = null; if (cfg.foco === 'sim') campo.focus(); }
    const certos = marcas('correct'), erros = marcas('incorrect');
    const acertou = certos > K.certos, errou = erros > K.erros;
    if (acertou) falar(t().pCerto);
    if (errou) falar(fmt(t().cErrado, textoErros()));
    K.certos = certos; K.erros = erros;
    const agora = (g.getHistorySANs() || []).slice(), continua = K.chave && agora.length >= K.sans.length && K.sans.every((x, i) => x === agora[i]);
    if (!joga || vezDe(g) !== g.getPlayingAs()) return;
    const ult = agora[agora.length - 1];
    if (continua && agora.length > K.sans.length && !acertou && !errou) {
      // The opponent's answer inside the same puzzle.
      if (ult) falar(XA.falarLance(g.getLastMove() || { san: ult }, cfg));
      K.sans = agora;
    } else if (!continua || agora.length !== K.sans.length) {
      // New puzzle: the opponent's first move has just been played.
      if (!agora.length) { if (K.vazioDesde && Date.now() - K.vazioDesde < 900) return; if (!K.vazioDesde) { K.vazioDesde = Date.now(); return; } }
      K.sans = agora; K.chave = g.getFEN(); K.vazioDesde = 0; origem = null;
      falar([fmt(t().cVez, g.getPlayingAs() === 1 ? t().brancas : t().pretas), ult ? XA.falarLance(g.getLastMove() || { san: ult }, cfg) : ''].filter(Boolean).join('. '));
    }
  }
  function tempoCorrida() {
    const e = [...(lateral()?.querySelectorAll('*') || [])].find(x => !x.children.length && visivel(x) && /^\d+:\d\d(\.\d)?$/.test(x.textContent.trim()));
    return e ? e.textContent.trim() : '';
  }
  async function iniciarCorrida(modo) {
    const g = G();
    if (jogando(g) || corridaRodando()) return falar(textoPontos());
    const bs = () => botoesSite().filter(b => b.closest('#board-layout-sidebar'));
    if (modo) {
      const re = { 3: /^3 min/i, 5: /^5 min/i, survival: /^(sobreviv|superviv|surviv)/i }[modo];
      if (!re) return falar(t().cModos);
      let b = bs().find(x => re.test(rotuloDe(x)));
      if (!b) { // after a rush: go back to the choice
        bs().find(x => /^(nova corrid|nueva carrera|new rush)/i.test(rotuloDe(x)))?.click();
        await esperarAte(() => bs().some(x => re.test(rotuloDe(x))), 3000);
        b = bs().find(x => re.test(rotuloDe(x)));
      }
      if (!b) return falar(t().semBotao);
      b.click();
      // Never starts a mode other than the one asked for.
      if (!await esperarAte(() => /selected/.test(bs().find(x => re.test(rotuloDe(x)))?.getAttribute('class') || ''), 1500)) return falar(t().semBotao);
    }
    const ok = primario();
    if (!ok) return falar(t().semBotao);
    falar(t().cComecou); ok.click();
  }
  // Returns true when the command was handled here.
  function comandoCorrida(c, arg) {
    const dentro = jogando(G()) || corridaRodando();
    switch (c) {
      case 'rush': if (arg || !/battle/.test(semLingua())) { if (arg) iniciarCorrida(arg); else falar(t().cModos); } else return false; return true;
      case 'play': case 'start': iniciarCorrida(''); return true;
      case 'score': falar(textoPontos()); return true;
      case 'clock': case 'time': case 'c': falar(tempoCorrida() ? fmt(t().cTempo, tempoCorrida()) : t().cSemTempo); return true;
      case 'exit': case 'resign':
        if (!dentro) return false;
        if (Date.now() - saindo > 10000) { saindo = Date.now(); falar(t().cSair); } else { saindo = 0; clicarBotao(/^(sair|salir|exit|quit|leave)$/i); }
        return true;
      case 'hint': case 'dica': case 'pista': case 'v': case 'solution': case 'takeback': case 'rematch': case 'new': case 'draw': case 'abort': case 'o': case 'rating': case 'r': case 't': case 'm': case 'prev': case 'next': case 'first': case 'end':
        if (c === 't') falar(situacao()); else falar(t().pNaoServe);
        return true;
    }
    return false;
  }
  const podeRepetirAqui = g => emProblema() && podeRepetir(g);
  function minhaVez(g) {
    if (assistindo(g)) { falar(t().asSo); return false; }
    if (terminadaDeOutros(g)) { falar(resultado()); return false; }
    if (emCorrida()) { if (jogando(g) && vezDe(g) === g.getPlayingAs()) return true; falar(situacao()); return false; }
    if (podeRepetirAqui(g)) return true;
    if (emProblema() && estadoP(g) !== 'jogar') { falar(situacao()); return false; }
    if (acabou(g)) { falar(t().acabou); return false; }
    if (!jogando(g)) { falar(t().semPartida); return false; }
    if (!g.isAtEndOfLine()) { g.selectLineEnd(); pintar(); falar(t().revendo); return false; }
    if (vezDe(g) !== g.getPlayingAs()) { falar(t().naoVez); return false; }
    return true;
  }

  // Premoves are the site's own feature, only in online games. The extension never holds a move
  // to play it later by itself: it marks the premove on the board and checks the site's highlight.
  const podePremove = g => emOnline() && jogando(g) && vezDe(g) !== g.getPlayingAs() && g.isAtEndOfLine();
  // Squares highlighted on the site's board, and the pieces it draws, by square.
  const classeCasa = q => 'square-' + (XA.COLUNAS.indexOf(q[0]) + 1) + q[1];
  const realce = q => !!board()?.querySelector('.highlight.' + classeCasa(q));
  function pecasDesenhadas() {
    const r = {};
    for (const e of board()?.querySelectorAll('.piece') || []) {
      const k = e.getAttribute('class') || '', p = k.match(/\b([wb])([pnbrqk])\b/), q = k.match(/\bsquare-([1-8])([1-8])\b/);
      if (p && q) r[XA.COLUNAS[q[1] - 1] + q[2]] = p[1] + p[2];
    }
    return r;
  }
  // A premove shows up in three ways: the site's premove color, both squares highlighted,
  // or an own piece drawn away from where the position says it is.
  function premoveMarcado(g) {
    if (!g) return false;
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(g.getOptions?.().premoveHighlightColor || '');
    const alvo = m && m.slice(1).map(x => parseInt(x, 16)).join(',');
    if (alvo && [...(board()?.querySelectorAll('.highlight') || [])].some(e => (getComputedStyle(e).backgroundColor.match(/\d+/g) || []).slice(0, 3).join(',') === alvo)) return true;
    if (vezDe(g) === g.getPlayingAs()) return false;
    const ultimo = g.getLastMove?.() || {}, doUltimo = [ultimo.from, ultimo.to];
    if (premove && !doUltimo.includes(premove.from) && !doUltimo.includes(premove.to) && realce(premove.from) && realce(premove.to)) return true;
    const cor = g.getPlayingAs() === 1 ? 'w' : 'b', casas = XA.lerFen(g.getFEN()), d = pecasDesenhadas();
    if (!Object.keys(d).length) return false;
    return Object.keys(casas).some(q => casas[q].c === cor && d[q] !== cor + casas[q].t);
  }
  function botaoDireito() {
    const b = board(), r = b.getBoundingClientRect(), op = { bubbles: true, cancelable: true, composed: true, clientX: r.left + r.width / 2 + 5, clientY: r.top + r.height / 2 + 5, button: 2, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    b.dispatchEvent(new PointerEvent('pointerdown', { ...op, buttons: 2 }));
    b.dispatchEvent(new PointerEvent('pointerup', { ...op, buttons: 0 }));
  }
  // Leaves nothing behind: no premove in the queue and no selected piece.
  async function limparSite(g) {
    botaoDireito();
    await espera(30);
    // A click on a square no own piece can reach, now or later, only drops the selection.
    const cor = g.getPlayingAs() === 1 ? 'w' : 'b', casas = XA.lerFen(g.getFEN());
    const minhas = Object.keys(casas).filter(q => casas[q].c === cor);
    const presa = sujeira && minhas.includes(sujeira) && realce(sujeira) && ![g.getLastMove?.()?.from, g.getLastMove?.()?.to].includes(sujeira) ? sujeira : null;
    if (presa) {
      const proibidas = new Set([...XA.pseudo(g.getFEN(), cor, true).filter(x => x.from === presa).map(x => x.to), ...(vezDe(g) === g.getPlayingAs() ? g.getLegalMoves().map(x => x.to) : []), ...minhas]);
      const neutra = Object.keys(botoes).find(q => !proibidas.has(q) && !casas[q]);
      if (neutra) { clicarCasa(neutra); await espera(30); }
    }
    sujeira = null;
  }
  async function marcarPremove(l) {
    const g = G();
    if (ocupado) return falar(t().aguarde);
    ocupado = true;
    try {
      const antes = g.getFEN(), ainda = () => G() === g && podePremove(g) && g.getFEN() === antes;
      // A new premove replaces the previous one: never two in the queue.
      if (premove || sujeira || premoveMarcado(g)) {
        await limparSite(g);
        if (ainda() && !await esperarAte(() => !premoveMarcado(g), 400)) return falar(t().preJa);
        premove = null;
        if (!ainda()) return falar(t().preTarde);
      }
      sujeira = l.from;
      clicarCasa(l.from); await espera(50);
      if (!ainda()) { await limparSite(g); return falar(t().preTarde); }
      clicarCasa(l.to);
      premove = l;
      await esperarAte(() => premoveMarcado(g) || !ainda(), 500);
      origem = null;
      if (!ainda()) return; // the opponent moved meanwhile: moves are announced, leftovers are cleaned before the next move
      if (!premoveMarcado(g)) {
        premove = null;
        // Not confirmed: make sure it cannot be played later.
        await limparSite(g);
        return falar(t().preNao);
      }
      sujeira = null;
      falar(fmt(t().preOk, l.san ? XA.falarSan(l.san, cfg) : `${t().pecas[l.piece][0]} ${XA.casa(l.to, cfg)}`));
    } finally { ocupado = false; pintar(); }
  }
  async function tirarPremove(g) {
    await limparSite(g);
    const ok = await esperarAte(() => !premoveMarcado(g), 500);
    if (ok) premove = null;
    return ok;
  }
  async function cancelarPremove() {
    const g = G(), antes = g.getFEN();
    if (!premoveMarcado(g)) { premove = null; return falar(situacao()); }
    const ok = await tirarPremove(g);
    if (g.getFEN() !== antes) return; // the opponent moved meanwhile: the moves are announced
    falar(ok ? t().preCancel : t().preNaoCancel);
  }
  async function tentar(s) {
    const g = G();
    if (emAnalise() && revisaoLiberada()) {
      const r = XA.acharLance(s, g.getLegalMoves(), cfg);
      return r.erro ? falar(r.erro) : jogar(r.lance, true);
    }
    if (podePremove(g)) {
      const r = XA.acharPremove(s, g.getFEN(), g.getPlayingAs() === 1 ? 'w' : 'b', cfg);
      return r.erro ? falar(r.erro) : marcarPremove(r.lance);
    }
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
    const g = G(), pre = podePremove(g), livre = emAnalise() && revisaoLiberada();
    if (!pre && !livre && !minhaVez(g)) return;
    const p = XA.lerFen(g.getFEN())[q], minha = (livre ? vezDe(g) : g.getPlayingAs()) === 1 ? 'w' : 'b';
    if (p && p.c === minha) {
      if (origem === q) { origem = null; falar(t().cancelada); }
      else { origem = q; falar(fmt(t().selecao, `${XA.descrever(p, cfg)} ${XA.casa(q, cfg)}`)); }
      return pintar();
    }
    if (!origem) return falar(t().nadaSel);
    if (pre) {
      const l = XA.pseudo(g.getFEN(), minha, true).find(x => x.from === origem && x.to === q && (!x.promotion || x.promotion === 'q'));
      return l ? marcarPremove(l) : falar(t().ilegal + XA.casa(q, cfg));
    }
    const l = g.getLegalMoves().find(x => x.from === origem && x.to === q && (!x.promotion || x.promotion === 'q'));
    if (!l) return falar(t().ilegal + XA.casa(q, cfg));
    jogar(l, livre);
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
    for (let i = 0; i < ms / 25 && !f(); i++) await espera(25);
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
  // The time control box is the one that looks like a time control: in the custom challenge
  // screen the first box is the opponent.
  const quedaTempo = () => quedas().find(b => XA.ehRitmo(texto1(b).replace(/\s*\(.*\)\s*$/, '')));
  const personalizado = () => quedas().length > 1 && quedas()[0] !== quedaTempo();
  const textoDesafio = r => [texto1(quedaTempo()), r === undefined ? textoRating() : r, personalizado() ? texto1(quedas()[0]) : ''].filter(Boolean).join(', ');
  const noSaguao = g => emOnline() && !emArena() && /\/play\/(online|arena|tournament)\b/.test(location.pathname) && !jogando(g) && !acabou(g) && quedas().length > 0 && !!primario();
  const ritmos = () => [...lateral().querySelectorAll('button')].filter(b => visivel(b) && !b.classList.contains('cc-dropdown-button-component') && XA.ehRitmo(texto1(b)));
  const chaveRating = () => lateral()?.querySelector('input[class*="cc-switch"]');
  async function abrirRitmos() {
    if (!ritmos().length) { quedaTempo()?.click(); await esperarAte(() => ritmos().length, 2000); }
    const mais = quedas().find(b => RE.mais.test(texto1(b)));
    if (mais) { const n = ritmos().length; mais.click(); if (!await esperarAte(() => ritmos().length > n, 700)) { mais.click(); await espera(300); } }
  }
  const textoRating = () => chaveRating() ? (chaveRating().checked ? t().oCom : t().oSem) : '';
  // Says that the challenge was sent only after the site shows the search (or the game starts).
  async function lancar() {
    const b = primario();
    if (!b) return falar(t().semBotao);
    if (lancando) return falar(t().aguarde);
    lancando = true;
    try {
      pedido = textoDesafio();
      b.click();
      await esperarAte(() => jogando(G()) || achar(RE.cancelar) || !noSaguao(G()), 4000);
      if (jogando(G())) return; // the start of the game is announced
      // A player still in a tournament is sent back to it by the site, and nothing is looked for.
      if (await esperarAte(emArena, 1000)) return falar(t().arPlay);
      falar(noSaguao(G()) && !achar(RE.cancelar) ? t().oNaoLancou : fmt(t().oLancado, pedido));
    } finally { lancando = false; }
  }
  async function desafio(x) {
    await abrirRitmos();
    const alvo = () => ritmos().find(b => XA.ritmo(texto1(b)) === XA.ritmo(x));
    const opcoes = ritmos().map(texto1).join(', ');
    if (!x) return falar(fmt(t().tempos, opcoes));
    // Not one of the site's buttons: its custom time form, with minutes, seconds and increment.
    if (!alvo()) return XA.relogio(x) && formPerson() ? ritmoPerson(XA.relogio(x)) : falar(fmt(t().semTempo, opcoes));
    if (!XA.ritmo(x)) return falar(fmt(t().semTempo, opcoes));
    const rating = textoRating(); // the menu may close after the choice
    alvo().click();
    // Only selects: the challenge is sent by "play".
    if (!await esperarAte(() => XA.ritmo(texto1(quedaTempo())) === XA.ritmo(x), 2000)) return falar(t().oMarcado);
    falar(fmt(t().oMarcou, textoDesafio(rating || undefined)));
  }
  const formPerson = () => lateral()?.querySelector('form.time-selector-custom-component');
  async function ritmoPerson(q) {
    const f = formPerson(), [m, s, i] = f.querySelectorAll('input'), rating = textoRating();
    // The site's form only sees what is typed: set the value as typing would.
    const escrever = (e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, String(v)); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
    if (!m || !s || !i) return falar(t().oMarcado);
    escrever(m, Math.floor(q.seg / 60)); escrever(s, q.seg % 60); escrever(i, q.inc);
    (f.querySelector('button[type="submit"]') || f.querySelector('button'))?.click();
    const igual = () => { const r = XA.relogio(texto1(quedaTempo())); return !!r && r.seg === q.seg && r.inc === q.inc; };
    if (!await esperarAte(igual, 2000)) return falar(t().oMarcado);
    falar(fmt(t().oMarcou, textoDesafio(rating || undefined)));
  }
  // Challenge link: the site's button turns into the address. Entering the screen again makes sure
  // the link has the time control and the rating that are selected now.
  async function criarLink() {
    if (lancando) return falar(t().aguarde);
    lancando = true;
    try {
      const bs = () => [...(lateral()?.querySelectorAll('button') || [])].filter(visivel);
      const voltar = () => bs().find(b => /^(voltar|volver|atr.s|back)$/i.test(rotuloDe(b)));
      const abrir = () => bs().find(b => /^(desafio personalizado|desaf.o personalizado|custom challenge)$/i.test(rotuloDe(b)));
      const criar1 = () => bs().find(b => /^(link do desafio|enlace del? desaf.o|challenge link)$/i.test(rotuloDe(b)));
      const pronto = () => bs().map(b => XA.linkDesafio(rotuloDe(b))).find(Boolean) || '';
      if (pronto() && voltar()) { voltar().click(); await esperarAte(abrir, 2000); }
      if (!criar1()) { abrir()?.click(); await esperarAte(criar1, 2500); }
      if (jogando(G()) || !criar1()) return falar(t().semBotao);
      const desc = [texto1(quedaTempo()), textoRating()].filter(Boolean).join(', ');
      criar1().click();
      if (!await esperarAte(pronto, 4000)) return falar(t().lkNao);
      const link = pronto();
      let ok = false;
      try { await navigator.clipboard.writeText(link); ok = true; } catch { ok = copiarAntigo(link); }
      linkAberto = Date.now();
      falar(ok ? fmt(t().lkOk, desc) : fmt(t().lkTexto, link));
    } finally { lancando = false; }
  }
  async function marcarRating(quer) {
    await abrirRitmos();
    const k = chaveRating();
    if (!k) return falar(t().semBotao);
    if (k.checked !== quer) { k.click(); await esperarAte(() => chaveRating()?.checked === quer, 1500); }
    falar(textoSaguao());
  }
  const textoSaguao = () => linkAberto ? t().lkAberto : personalizado() ? fmt(t().oPerson, textoDesafio()) : fmt(t().oSaguao, textoDesafio());
  // While the challenge link waits for the friend, "play" would send a second, open challenge.
  // "cancel" withdraws the link with the site's own button.
  async function cancelarLink() {
    const bs = [...(lateral()?.querySelectorAll('button') || [])].filter(visivel);
    const b = bs.find(x => RE.cancelar.test(rotuloDe(x))) || bs.find(x => /^(voltar|volver|atr.s|back)$/i.test(rotuloDe(x)));
    linkAberto = 0;
    if (!b) return falar(t().lkSumiu);
    b.click();
    await espera(400);
    falar(t().lkCancelado);
  }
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
  // "new" and "rematch" in online games: the site answers only on the screen, so say what happened.
  async function pedir(re, frase) {
    const b = achar(re);
    if (!b) return falar(t().semBotao);
    const nome = rotuloDe(b).replace(/\s+/g, ' ');
    pedido = re === RE.novo ? nome.replace(/^(nova|novo|nueva|nuevo|new)\s+/i, '') : nome;
    b.click();
    await esperarAte(() => jogando(G()) || achar(RE.cancelar), 4000);
    if (jogando(G())) return; // the start of the game is announced
    falar(achar(RE.cancelar) ? fmt(frase, nome) : fmt(t().oApertei, nome));
  }
  // Closes the tournament tab the site keeps in its side panel. Never during a game.
  function fecharEvento() {
    const aba = abaEvento();
    if (jogando(G())) return falar(situacao());
    if (!aba) return falar(t().arAba);
    const nome = nomeAba(aba);
    confirmar('close', fmt(t().arFechar, nome), async () => {
      const x = abaEvento();
      if (!x || jogando(G()) || nomeAba(x) !== nome) return falar(t().arAba);
      x.querySelector('.tabs-close').click();
      // Closing an arena's tab asks "leave this arena?": the player has already confirmed.
      const sim = () => [...document.querySelectorAll('.cc-confirmation-popover-buttons button, button')].find(b => visivel(b) && !painel?.contains(b) && /^(sim|s[ií]|yes)$/i.test(rotuloDe(b)) && /deixar|dejar|leave|sair|salir/i.test(b.parentElement?.parentElement?.innerText || ''));
      const saiu = await esperarAte(sim, 1500) && !!sim();
      if (saiu) {
        sim().click();
        // The popover may ignore a bare click: then the whole pointer sequence.
        if (await esperarAte(() => !sim(), 700) === false && sim()) { const r = sim().getBoundingClientRect(); for (const tp of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) sim()?.dispatchEvent(new (tp.startsWith('pointer') ? PointerEvent : MouseEvent)(tp, { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 })); }
      }
      // The site reuses the same tab for the next tournament the player is in: the name tells.
      const outro = () => abaEvento() && nomeAba(abaEvento()) !== nome ? nomeAba(abaEvento()) : '';
      if (!await esperarAte(() => !abaEvento() || abaEvento() !== x || outro(), 3000)) return falar(t().semBotao);
      falar(outro() ? fmt(t().arOutro, outro()) : saiu ? t().arSaiu : t().arFechou);
    });
  }
  // Returns true when the command was handled here.
  function comandoOnline(c, resto) {
    const g = G(), s = noSaguao(g);
    switch (c) {
      case 'time': if (s) desafio(resto); else falar(t().oSoSaguao); return true;
      case 'play': case 'start': if (linkAberto && !jogando(g)) falar(t().lkAberto); else if (s) lancar(); else falar(t().oSoSaguao); return true;
      case 'link': if (linkAberto && !jogando(g)) falar(t().lkAberto); else if (s) criarLink(); else falar(t().oSoSaguao); return true;
      case 'rated': case 'casual': if (s) marcarRating(c === 'rated'); else falar(t().oSoSaguao); return true;
      case 'cancel': if (jogando(g)) { cancelarPremove(); return true; }
        if (linkAberto) { cancelarLink(); return true; }
        if (!jogando(g) && clicarBotao(RE.cancelar)) falar(t().oCancelado); return true;
      case 'abort': if (clicarBotao(RE.abortar)) falar(t().oAborto); return true;
      case 'new':
        if (jogando(g)) falar(situacao());
        else if (area() === 'busca') falar(t().oJaBusca);
        else if (s) falar(textoSaguao());
        else pedir(RE.novo, t().oNovo);
        return true;
      case 'rematch': case 'revanche': case 'revancha':
        if (resto && resto !== 'swap') return false;
        if (jogando(g)) falar(situacao());
        else if (area() === 'busca') falar(t().oJaBusca);
        else pedir(RE.revanche, t().oRevanche);
        return true;
      case 'close': fecharEvento(); return true;
      case 'event': if (jogando(g)) falar(situacao()); else if (abaEvento()) abaEvento().click(); else falar(t().arAba); return true;
      case 'draw': empate(); return true;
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
  // Classifications come from the icons of the site's move list. They are kept while the page
  // is open, because the analysis screen does not repeat them.
  function lerClasses() {
    const nos = [...(lateral()?.querySelectorAll('.main-line-ply') || [])];
    if (!partida.length || nos.length !== partida.length) return;
    const novo = nos.map(n => {
      const f = n.querySelector('.node-annotation-icon .icon-background');
      return f ? XA.classeDaCor(f.getAttribute('fill')) || XA.classeDaCor(getComputedStyle(f).fill) : '';
    });
    if (novo.some(Boolean)) classes = novo;
  }
  const nomeClasse = i => classes[i] ? t().classes[classes[i]] : '';
  function erros() {
    lerClasses();
    if (!classes.some(Boolean)) return falar(t().clSem);
    const r = partida.map((san, i) => XA.RUINS.includes(classes[i]) ? `${numerado({ san }, i)}: ${nomeClasse(i)}` : '').filter(Boolean);
    if (r.length) r.forEach(falar); else falar(t().clNenhum);
  }
  // Site engine lines: piece letters are icons there, so they are rebuilt from the icon class.
  const PECA_ICONE = { knight: 'N', bishop: 'B', rook: 'R', queen: 'Q', king: 'K' };
  function lanceDoNo(no) {
    const ic = (no.querySelector('.move-san-figurine')?.getAttribute('class') || '').match(/\b(knight|bishop|rook|queen|king)-/);
    const san = no.innerText.replace(/\s+/g, '').replace(/^\d+\.+/, '');
    if (!ic) return san;
    const l = PECA_ICONE[ic[1]];
    return /=$/.test(san) ? san + l : l + san;
  }
  function linhasSite() {
    return [...(lateral()?.querySelectorAll('.engine-line-component') || [])].filter(visivel).map(l => ({
      nota: (l.querySelector('.score-text-score')?.innerText || '').trim(),
      lances: [...l.querySelectorAll('.engine-line-node')].map(lanceDoNo).filter(Boolean)
    })).filter(l => l.nota && l.lances.length);
  }
  const falarLinha = (l, i, max) => fmt(t().aLinha, i + 1, XA.falarNota(l.nota, cfg), l.lances.slice(0, max).map(x => XA.falarLance({ san: x }, cfg)).join(', '));
  function comandoAnalise(c, arg) {
    const ls = linhasSite();
    switch (c) {
      case 'eval': falar(ls[0] ? XA.falarNota(ls[0].nota, cfg) : t().aSem); return true;
      case 'best': falar(ls[0] ? fmt(t().aMelhor, `${XA.falarLance({ san: ls[0].lances[0] }, cfg)}. ${XA.falarNota(ls[0].nota, cfg)}`) : t().aSem); return true;
      case 'lines': if (ls.length) ls.forEach((l, i) => falar(falarLinha(l, i, 5))); else falar(t().aSem); return true;
      case 'line': { const i = (parseInt(arg, 10) || 1) - 1; falar(ls[i] ? falarLinha(ls[i], i, 20) : t().aSem); return true; }
      case 'engine': {
        const k = chaveRating();
        if (!k) { falar(t().semBotao); return true; }
        const quer = !k.checked;
        k.click();
        esperarAte(() => chaveRating()?.checked === quer, 1000).then(ok => falar(ok ? (quer ? t().aLigada : t().aDesligada) : t().semBotao));
        return true;
      }
      case 'main': voltarPartida(); return true;
    }
    return false;
  }
  // Steps back until the position belongs to the game again. At that point the site's history
  // is the whole game, so the current line is a beginning of it and more than that.
  async function voltarPartida() {
    const g = G();
    const naPartida = () => { const x = linhaAtual(g).map(y => y.san); return x.every((s, i) => s === partida[i]); };
    for (let i = 0; i < 300 && !naPartida(); i++) { g.moveBackward(); await espera(10); }
    origem = null; pintar(); resumo();
    falar(fmt(t().aPartida, lanceAtual()));
  }
  async function passo(qual) {
    const g = G(), antes = comentario(), n = linhaAtual(g).length, total = (g.getHistorySANs() || []).length;
    if (qual === 'prev' && n === 0) return falar(t().comeco);
    if (qual === 'next' && n >= total) return falar(t().fimLances);
    ({ prev: () => g.moveBackward(), next: () => g.moveForward(), first: () => g.selectLineStart(), end: () => g.selectLineEnd() })[qual]();
    const vez1 = ++passoAtual;
    await esperarAte(() => comentario() !== antes, document.querySelector('.move-feedback-box-component') ? 1800 : 100);
    if (vez1 !== passoAtual) return; // another step was asked meanwhile
    pintar(); resumo();
    const depois = comentario();
    const x = linhaAtual(g), i = x.length - 1;
    const classe = i >= 0 && x[i].san === partida[i] && x.every((y, k) => y.san === partida[k]) ? nomeClasse(i) : '';
    // The comment usually already says the classification.
    falar([lanceAtual(), depois !== antes ? depois : '', classe && !(depois !== antes && depois.toLowerCase().includes(classe.toLowerCase())) ? classe : ''].filter(Boolean).join('. '));
  }
  const botaoRetry = () => achar(RE.retry) || botoesSite().find(b => b.closest('#board-layout-sidebar') && /danger/.test(b.getAttribute('class') || ''));
  const prontoP = g => !!g && estadoP(g) === 'jogar' && vezDe(g) === g.getPlayingAs();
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

  function navegar(c, arg) {
    const g = G();
    // Puzzles are not games: leaving them is fine.
    if (!emMenu() && !emProblema() && (jogando(g) || (emCorrida() && corridaRodando()))) return falar(t().navJogo);
    if (area() === 'busca') return falar(t().navBusca);
    const raiz = (location.pathname.match(/^\/[a-z]{2}(-[A-Z]{2})?(?=\/)/) || [''])[0];
    const ir = (caminho, nome) => { try { sessionStorage.setItem('xa-foco', String(Date.now())); } catch { /* the focus just will not follow */ } falar(fmt(t().navIndo, nome)); setTimeout(() => location.assign(caminho), 350); };
    if (c === 'profile' || c === 'statistics') {
      // The player's own page is the one the site's menu links to.
      const l = document.querySelector('nav a[href*="/member/"]'), nome = l && new URL(l.href).pathname.match(/\/member\/([\w-]+)/)?.[1];
      if (!nome) return falar(t().menuSemLogin);
      return ir(`${raiz}/${c === 'profile' ? 'member' : 'stats'}/${nome}`, t().paginas[c]);
    }
    if (c === 'challenge') return /^[\w-]{2,40}$/.test(arg || '') ? ir(`${raiz}/play/${arg}`, arg) : falar(t().desafiar);
    if (c === 'watch') return ir('/events', t().paginas.events);
    const PAG = { tournaments: '/tournaments', rush: '/puzzles/rush', battle: '/puzzles/battle', free: '/analysis', home: '/home', settings: '/settings', archive: '/games/archive', friends: '/friends', messages: '/messages' };
    if (PAG[c]) return ir(raiz + PAG[c], t().paginas[c]);
    if ((c === 'lobby' || c === 'play') && emArena() && abaNova()) { falar(fmt(t().navIndo, t().locais.saguao)); abaNova().click(); return; }
    // The site may send the player back to the last tournament visited: remember what was asked.
    if (c === 'lobby' || c === 'play') try { sessionStorage.setItem('xa-saguao', String(Date.now())); } catch { /* the site decides */ }
    if (c === 'lobby' || c === 'play') return ir(raiz + '/play/online', t().locais.saguao);
    if (c === 'computer') return ir(raiz + '/play/computer', t().locais.escolha);
    if (c === 'puzzles') return ir(raiz + '/puzzles/learning', t().navProblemas);
    const jogo = XA.paginaDaPartida(location.pathname);
    if (jogo) return ir(jogo, t().navPartida);
    // Screens with their own back button, such as the custom challenge and the puzzles.
    const voltar = [...(lateral()?.querySelectorAll('button') || [])].find(b => visivel(b) && /^(voltar|volver|atr.s|back)$/i.test(rotuloDe(b)));
    if (voltar && (emOnline() || emProblema())) { falar(t().navVolta); voltar.click(); return; }
    if (history.length > 1) { try { sessionStorage.setItem('xa-foco', String(Date.now())); } catch { /* same */ } falar(t().navVolta); setTimeout(() => history.back(), 350); return; }
    return ir(raiz + '/play/online', t().locais.saguao);
  }

  // Arena: everything is read from the site's own tournament tab.
  const naArena = s => lateral()?.querySelector(s);
  const limpo = e => (e?.innerText || '').replace(/\s+/g, ' ').trim();
  const meuNome = () => (document.querySelector('nav a[href*="/member/"]')?.getAttribute('href') || '').match(/\/member\/([\w-]+)/)?.[1]?.toLowerCase() || '';
  // The site repeats the player's own row, pinned at the bottom: it is marked, and left out of the list.
  const classificacao = (todas = true) => [...(lateral()?.querySelectorAll('.arena-standings-row-component') || [])].filter(l => todas || !l.classList.contains('arena-standings-tab-user-standing')).map(l => ({
    lugar: limpo(l.querySelector('.arena-standings-row-place')).replace(/\D/g, ''),
    nome: limpo(l.querySelector('[class*="username"]')) || limpo(l.querySelector('.cc-user-block-component')),
    rating: limpo(l.querySelector('[class*="user-rating"]')).replace(/[()]/g, ''),
    pontos: limpo(l.querySelector('.arena-standings-row-points'))
  })).filter(x => x.nome);
  const minhaLinha = () => classificacao().find(x => meuNome() && x.nome.toLowerCase().split(/[ (]/)[0] === meuNome());
  const botaoArena = re => [...(lateral()?.querySelectorAll('.arena-footer-component button, .arena-header-component button, .arena-tab-container button') || [])].find(b => visivel(b) && re.test(rotuloDe(b)));
  const RE_ENTRAR = /^(entre|entrar|participar|join|unirse|.nete)$/i, RE_PROX = /^(pr.xim[ao]( partida| jogo)?( de arena)?|next( arena)?( game| match)?|siguiente( partida)?( de arena)?)$/i;
  // After a tournament game the site offers the next one, in the result window and in the side panel.
  const botaoProxArena = () => [...document.querySelectorAll('button')].find(b => visivel(b) && !painel?.contains(b) && /arena/i.test(rotuloDe(b)) && RE_PROX.test(rotuloDe(b).replace(/\s+/g, ' ')));
  const RE_SAIR = /^(sair|sair do torneio|pausar|pausa|leave|leave tournament|withdraw|pause|salir|abandonar|retirarse|cancelar|cancel)$/i;
  function textoArena() {
    const eu = minhaLinha(), tempo = limpo(naArena('.arena-header-timer'));
    return [limpo(naArena('.arena-header-info')), tempo && fmt(t().arFaltam, tempo), eu ? fmt(t().arLugar, eu.lugar, eu.pontos) : '', botaoArena(RE_ENTRAR) ? t().arJoin : esperaArena() !== t().semPartida ? esperaArena() : ''].filter(Boolean).join('. ');
  }
  function confirmar(chave, frase, acao) {
    if (pendente.chave === chave && Date.now() - pendente.em <= 10000) { pendente = { chave: '', em: 0 }; return acao(); }
    pendente = { chave, em: Date.now(), acao };
    falar(frase);
  }
  async function entrarArena(b) {
    const antes = ultimoPedido = Date.now();
    b.click();
    falar(t().arPedido);
    // The answer is either the button going away or a notice with the reason.
    const ok = await esperarAte(() => !botaoArena(RE_ENTRAR) || ultimoAviso > antes, 4000);
    if (!botaoArena(RE_ENTRAR)) falar(t().arEntrou);
    else if (!ok) falar(t().arNaoEntrou);
  }
  // Returns true when the command was handled here.
  function comandoArena(c) {
    if (jogando(G())) return false;
    switch (c) {
      case 'join': {
        const b = botaoArena(RE_ENTRAR);
        if (!b) falar(t().semBotao);
        else confirmar('join', fmt(t().arEntrar, limpo(naArena('.arena-header-header')) || t().locais.arena), () => { const x = botaoArena(RE_ENTRAR); if (x) entrarArena(x); else falar(t().semBotao); });
        return true;
      }
      case 'leave': {
        const b = botaoArena(RE_SAIR);
        if (!b) falar(t().semBotao);
        else confirmar('leave', fmt(t().arSair, rotuloDe(b)), () => { const x = botaoArena(RE_SAIR); if (x) x.click(); else falar(t().semBotao); });
        return true;
      }
      case 'next': case 'continue': case 'continuar': {
        const b = botaoArena(RE_PROX);
        if (b) { b.click(); falar(t().arProx); } else falar(t().semBotao);
        return true;
      }
      case 'close': fecharEvento(); return true;
      case 'clock': case 'c': falar(limpo(naArena('.arena-header-timer')) ? fmt(t().arFaltam, limpo(naArena('.arena-header-timer'))) : t().semRelogio); return true;
      case 'standings': case 'classificação': case 'classificacao': case 'clasificación': case 'clasificacion': case 'ranking': lerClassificacao(); return true;
      case 'details': case 'detalhes': case 'detalles': case 'info': lerDetalhes(); return true;
      // These could send a challenge outside the tournament.
      case 'new': case 'rematch': case 'revanche': case 'revancha': case 'time': case 'play': case 'start': case 'rated': case 'casual': case 'cancel': case 'draw': case 'abort': case 'accept': case 'decline': case 'bot': case 'bots': case 'color':
        falar(t().arNaoServe); return true;
    }
    return false;
  }
  // The standings are in one of the tournament's tabs: open it when another one is showing.
  async function lerClassificacao() {
    if (!classificacao().length) {
      const aba = [...(lateral()?.querySelectorAll('.arena-tab-container .underlined-tabs-tab') || [])].find(b => /classifica|clasifica|standings|leaderboard/i.test(rotuloDe(b)));
      if (aba) { aba.click(); await esperarAte(() => classificacao().length, 3000); }
    }
    const l = classificacao(false);
    if (!l.length) return falar(t().arSemClass);
    const eu = minhaLinha();
    if (eu) falar(fmt(t().arLugar, eu.lugar, eu.pontos));
    const fala = ls => ls.map(x => fmt(t().arLinha, x.lugar, [x.nome, x.rating].filter(Boolean).join(' '), x.pontos));
    lerLista(fala(l), () => fala(classificacao(false)));
  }
  // The event details: a panel the site opens over the standings. Closed again if it was opened here.
  async function lerDetalhes() {
    const linhas = () => [...(naArena('.event-details-panel-component')?.querySelectorAll('.event-details-row-component') || [])].map(r => [limpo(r.querySelector('.event-details-row-label')), limpo(r.querySelector('.event-details-row-value'))].filter(Boolean).join(': ')).filter(Boolean);
    let abri = false;
    if (!linhas().length) {
      const b = [...(lateral()?.querySelectorAll('.arena-header-component button') || [])].find(x => /detalhes|detalles|details/i.test(rotuloDe(x)));
      if (!b) return falar(t().semBotao);
      b.click(); abri = true;
      await esperarAte(() => linhas().length, 3000);
    }
    const ls = linhas();
    if (abri) naArena('.event-details-panel-close')?.click();
    if (!ls.length) return falar(t().arSemDet);
    ls.forEach(x => falar(x));
  }
  // The site's notices (corner messages) are not announced by it. Each one has a dismiss button.
  const RE_FECHAR = /^(ignorar|dispensar|descartar|dismiss|ignore)$/i;
  function avisos() {
    const r = [];
    for (const b of document.querySelectorAll('button, [role="button"]')) {
      if (painel?.contains(b) || !visivel(b) || !RE_FECHAR.test(rotuloDe(b))) continue;
      let e = b, txt = '';
      for (let i = 0; i < 6 && e.parentElement && e.parentElement !== document.body; i++) {
        e = e.parentElement;
        // The notice itself, without its buttons.
        const botoesTxt = [...e.querySelectorAll('button, [role="button"]')].map(x => x.innerText.trim()).filter(Boolean);
        txt = e.innerText.replace(/\s+/g, ' ').trim();
        for (const x of botoesTxt.reverse()) txt = txt.replace(new RegExp(x.replace(/\s+/g, ' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$'), '').trim();
        if (txt.length >= 8) break;
      }
      if (txt.length >= 8 && txt.length <= 400) r.push({ txt, b, opcoes: [...e.querySelectorAll('button')].map(rotuloDe).filter(x => x && !RE_FECHAR.test(x)) });
    }
    return r;
  }
  const falarAviso = a => falar(fmt(t().avisoSite, a.txt + (a.opcoes.length ? '. ' + a.opcoes.join(', ') : '')));
  // Offers from the other side (draw, takeback, rematch, challenge): a box with an accept button
  // and a decline button. Those in the game's side panel come first.
  const RE_SIM = /^(aceitar|aceptar|accept)(\s+\S+)?$/i, RE_NAO = /^(recusar|rechazar|decline)(\s+\S+)?$/i;
  function propostas() {
    const r = [], emJogo = !emMenu() && permitido() && !emProblema() && jogando(G());
    for (const b of botoesSite()) {
      if (!RE_SIM.test(rotuloDe(b))) continue;
      let e = b, nao = null, txt = '';
      for (let i = 0; i < 6 && e.parentElement && e.parentElement !== document.body; i++) {
        e = e.parentElement;
        nao = nao || [...e.querySelectorAll('button')].find(x => visivel(x) && RE_NAO.test(rotuloDe(x)));
        if (!nao) continue;
        const copia = e.cloneNode(true);
        copia.querySelectorAll('button, [role="button"]').forEach(x => x.remove());
        txt = copia.textContent.replace(/\s+/g, ' ').trim();
        if (txt.length >= 8) break;
      }
      if (!nao || txt.length > 300) continue;
      const lado = !!b.closest('#board-layout-sidebar');
      // During a game, challenges from others stay quiet, as with the notices.
      if (emJogo && !lado && /desafi|challenge/i.test(txt)) continue;
      r.push({ txt, sim: b, nao, lado });
    }
    return r.sort((x, y) => y.lado - x.lado);
  }
  function vigiarPropostas() {
    const l = propostas();
    for (const p of l) {
      if (propostasVistas.includes(p.txt)) continue;
      const antes = avisosFalados.get('?' + p.txt) || 0;
      avisosFalados.set('?' + p.txt, Date.now());
      if (Date.now() - antes < 30000) continue;
      falar(fmt(t().prChegou, p.txt || t().prSem));
    }
    propostasVistas = l.map(p => p.txt);
  }
  // yes / no. Without an offer, accept and decline still press any accept or decline button
  // (cookie banners, for example).
  function responder(c) {
    const sim = ['yes', 'sim', 'si', 'sí', 'accept'].includes(c), p = propostas()[0];
    if (!p) return ['accept', 'decline'].includes(c) ? void clicarBotao(sim ? RE.aceitar : RE.recusar) : falar(t().prNenhuma);
    (sim ? p.sim : p.nao).click();
    falar(sim ? t().prAceita : t().prRecusada);
  }
  const RESPOSTAS = ['yes', 'sim', 'si', 'sí', 'accept', 'no', 'não', 'nao', 'decline'];
  function vigiarAvisos() {
    const agora = avisos(), chaves = agora.map(a => a.txt);
    // During a game, challenges from others stay quiet: "notices" reads them.
    const emJogo = !emMenu() && permitido() && !emProblema() && jogando(G());
    for (const a of agora) {
      if (avisosVistos.includes(a.txt)) continue;
      if (emJogo && /desafi|challenge/i.test(a.txt)) continue;
      // The player's own request was already announced; offers are announced with yes and no.
      if (a.opcoes.some(x => RE.cancelar.test(x) || RE_SIM.test(x))) continue;
      // The same notice may come and go, or come twice.
      const antes = avisosFalados.get(a.txt) || 0;
      avisosFalados.set(a.txt, Date.now());
      if (Date.now() - antes < 30000 && Date.now() - ultimoPedido > 8000) continue;
      ultimoAviso = Date.now();
      falarAviso(a);
    }
    avisosVistos = chaves;
  }
  function comandoAviso(c) {
    const l = avisos();
    if (!l.length) return falar(t().avisoNenhum);
    if (c === 'notices') return l.forEach(falarAviso);
    l[l.length - 1].b.click();
    falar(t().avisoFechado);
  }
  // Fallback for screens this extension does not know: the site's own buttons, by number.
  const listaBotoes = () => [...document.querySelectorAll('#board-layout-sidebar button, [class*="modal"] button, [role="dialog"] button, main button')].filter((b, i, a) => a.indexOf(b) === i && visivel(b) && !b.disabled && !painel?.contains(b));
  // Long lists are read ten at a time: "more" goes on where the last one stopped. At the end, the site's own
  // "show more" or next page button, when there is one, brings the next ones.
  let pagina = { itens: [], pos: 0, ler: null };
  const RE_MAIS = /^(carregar mais|mostrar mais|ver mais|load more|show more|view more|cargar m.s|mostrar m.s|ver m.s|pr.xima p.gina|next page|p.gina siguiente)$/i;
  const botaoMais = () => [...document.querySelectorAll('button, a[href], [role="button"]')].find(b => visivel(b) && !painel?.contains(b) && RE_MAIS.test(rotuloDe(b).replace(/\s+/g, ' ')));
  function lerLista(itens, ler) { pagina = { itens, pos: 0, ler }; maisLista(true); }
  async function maisLista(primeira) {
    if (!primeira && pagina.pos >= pagina.itens.length) {
      const b = pagina.ler && botaoMais();
      if (b) {
        const antes = pagina.ler().join('|');
        // The site's next page loads a whole new page: the list starts again there.
        try { sessionStorage.setItem('xa-lista', String(Date.now())); sessionStorage.setItem('xa-foco', String(Date.now())); } catch { /* it just will not be read by itself */ }
        b.click();
        if (await esperarAte(() => pagina.ler().join('|') !== antes, 5000)) {
          const novos = pagina.ler();
          // More of the same list, or another page of it, numbered from 1 again.
          if (novos.slice(0, pagina.itens.length).join('|') !== pagina.itens.join('|')) pagina.pos = 0;
          pagina.itens = novos;
        }
      }
      if (pagina.pos >= pagina.itens.length) return falar(pagina.itens.length ? t().lsFim : t().lsNada);
    }
    const fim = Math.min(pagina.pos + 10, pagina.itens.length);
    pagina.itens.slice(pagina.pos, fim).forEach(x => falar(x));
    pagina.pos = fim;
    if (fim < pagina.itens.length || (pagina.ler && botaoMais())) falar(t().lsMais);
  }
  async function continuarLista() {
    let pedida = 0;
    try { pedida = +sessionStorage.getItem('xa-lista') || 0; sessionStorage.removeItem('xa-lista'); } catch { return; }
    if (Date.now() - pedida > 20000) return;
    if (emTorneios()) { await esperarAte(() => torneios().length, 5000); comandoTorneio('list'); }
    else if (emEventos()) { await esperarAte(() => listaEventos().l.length, 5000); comandoEvento('list'); }
  }
  const RE_MAIS_CMD = /^(more|mais|m[aá]s)$/i;
  function comandoBotoes(c, arg) {
    if (!emMenu() && (jogando(G()) || (emCorrida() && corridaRodando()) || (emProblema() && estadoP(G()) === 'jogar'))) return falar(t().navJogo);
    const l = listaBotoes(), nome = b => rotuloDe(b).replace(/\s+/g, ' ').slice(0, 60) || t().btSem;
    if (c === 'buttons') {
      botoesListados = l;
      if (!l.length) return falar(t().btNenhum);
      falar(fmt(t().btLista, l.length));
      return lerLista(l.map((b, i) => `${i + 1}: ${nome(b)}`));
    }
    // Presses what was read, not whatever is at that place now.
    const b = botoesListados[+arg - 1];
    if (!b || !b.isConnected || !visivel(b)) return falar(t().btNum);
    falar(fmt(t().oApertei, nome(b)));
    b.click();
  }
  // After a game: straight to its address. If the page has none, the site's own button or link,
  // whose label may be repeated ("Game Review Game Review").
  function abrirAnalise(c) {
    const g = G();
    if (emProblema() || emCorrida() || jogando(g) || !acabou(g)) return falar(emProblema() ? t().pNaoServe : situacao());
    const tela = c === 'review' ? 'review' : 'analysis', nome = c === 'review' ? t().locais.revisao : t().locais.analise;
    const caminho = XA.paginaDaAnalise(location.pathname, tela);
    if (caminho) {
      if (c === 'review') try { sessionStorage.setItem('xa-review', String(Date.now())); } catch { /* the explanation just will not come */ }
      try { sessionStorage.setItem('xa-foco', String(Date.now())); } catch { /* the focus just will not follow */ }
      falar(fmt(t().navIndo, nome));
      setTimeout(() => location.assign(caminho), 350);
      return;
    }
    const re = c === 'review' ? RE.irRevisao : RE.irAnalise;
    const umaVez = x => { const p = rotuloDe(x).replace(/\s+/g, ' ').trim(), m = p.length % 2 ? (p.length - 1) / 2 : 0; return m && p.slice(0, m) === p.slice(m + 1) ? p.slice(0, m) : p; };
    const b = [...document.querySelectorAll('button, a[href]')].find(x => visivel(x) && !painel?.contains(x) && re.test(umaVez(x)));
    if (!b) return falar(t().semBotao);
    falar(fmt(t().navIndo, nome));
    b.click();
  }
  function copiarAntigo(texto) {
    const foco = document.activeElement, a = el('textarea', { value: texto });
    let ok = false;
    a.style.cssText = 'position:fixed;left:-9999px'; a.setAttribute('aria-hidden', 'true');
    painel.append(a); a.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    a.remove(); foco?.focus();
    return ok;
  }
  async function copiar(texto, nome) {
    let ok = false;
    try { await navigator.clipboard.writeText(texto); ok = true; } catch { /* fallback below */ }
    if (!ok) ok = copiarAntigo(texto);
    falar(ok ? fmt(t().copiado, nome) : t().naoCopiado);
  }
  function exportar(c, arg) {
    const g = G();
    // Nothing that could feed an engine leaves the page during a game or a puzzle.
    if (emProblema() || emCorrida() || jogando(g)) return falar(t().soDepois);
    if (c === 'fen') return copiar(g.getFEN(), 'FEN');
    if (arg === 'full') return copiar(g.getPGN(), 'PGN');
    const cab = { ...(g.getHeaders?.() || {}) };
    if (!cab.Result) cab.Result = g.getResult?.() || '*';
    return copiar(XA.pgnLimpo(cab, (partida.length && !emLivre() ? partida : g.getHistorySANs()) || []), 'PGN');
  }
  async function carregar(texto) {
    if (!texto) return falar(t().lVazio);
    const caixa = () => [...(lateral()?.querySelectorAll('input[type="text"], textarea') || [])].find(e => visivel(e) && /PGN|FEN/i.test(e.placeholder || ''));
    if (!caixa()) { achar(/^(nova an.lise|nuevo an.lisis|new analysis)/i)?.click(); await esperarAte(caixa, 2500); }
    const e = caixa();
    if (!e) return falar(t().semBotao);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, texto);
    e.dispatchEvent(new Event('input', { bubbles: true }));
    await espera(250);
    const b = achar(/^(carregar|cargar|load)$/i);
    if (!b) return falar(t().semBotao);
    b.click();
    const ok = await esperarAte(() => !caixa(), 4000);
    pintar(); resumo();
    falar(ok ? t().lCarregado : t().lNao);
  }
  // Rows of the site's tournament tables that link to a tournament.
  const torneios = () => [...document.querySelectorAll('main table tbody tr, #view table tbody tr, table tbody tr')].filter((x, i, a) => a.indexOf(x) === i && !painel?.contains(x)).map(tr => ({
    texto: [...tr.children].map(td => td.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).join(', '),
    link: [...tr.querySelectorAll('a[href]')].map(a => new URL(a.href)).find(u => u.origin === location.origin && /\/(play\/(arena|tournament)|tournament)\//.test(u.pathname))?.pathname
  })).filter(x => x.link && x.texto);
  function comandoTorneio(c) {
    if (c === 'list') {
      const ts = torneios();
      if (!ts.length) { falar(t().tNenhum); return true; }
      falar(fmt(t().tLista, ts.length)); lerLista(ts.map((x, i) => `${i + 1}: ${x.texto}`), () => torneios().map((x, i) => `${i + 1}: ${x.texto}`));
      return true;
    }
    if (/^\d+$/.test(c)) {
      const x = torneios()[+c - 1];
      if (!x) { falar(t().tNum); return true; }
      falar(fmt(t().navIndo, x.texto)); setTimeout(() => location.assign(x.link), 350);
      return true;
    }
    return false;
  }
  const NAVEGA = { watch: 'watch', events: 'watch', tournaments: 'tournaments', rush: 'rush', battle: 'battle', free: 'free', back: 'back', lobby: 'lobby', computer: 'computer', puzzles: 'puzzles', home: 'home', profile: 'profile', perfil: 'profile', settings: 'settings', statistics: 'statistics', archive: 'archive', friends: 'friends', amigos: 'friends', messages: 'messages' };
  function comandoMenu(s) {
    const [c0, a] = s.split(/\s+/), c = c0.toLowerCase();
    if (!a && (c === 'notices' || c === 'dismiss')) return comandoAviso(c);
    if (!a && RESPOSTAS.includes(c)) return responder(c);
    if (c === 'buttons' || (c === 'press' && a)) return comandoBotoes(c, a);
    if (RE_MAIS_CMD.test(c) && !a && pagina.itens.length) return maisLista();
    if (emTorneios() && !a && comandoTorneio(c)) return;
    if (emEventos() && !a && comandoEvento(c)) return;
    if (c === 'challenge' || c === 'friend') return navegar('challenge', a);
    if (!a && c === 'link') return falar(t().oSoSaguao);
    if (!a && (c === 'play' || c === 'online')) return navegar('play');
    if (!a && Object.hasOwn(NAVEGA, c)) return navegar(NAVEGA[c]);
    if (c === 'lang' && OPCOES.lingua.includes(a)) return mudar('lingua', a);
    if (c === 'config') { partes.config.open = true; return document.getElementById('xa-cfg-lingua').focus(); }
    if (['help', 'ajuda', 'ayuda', '?'].includes(c)) { mostrarAjuda(a === 'all' ? 'tudo' : area()); return partes.ajudaT.focus(); }
    falar(t().menuSoNav);
  }

  function comando(bruto) {
    const s = bruto.trim();
    if (emMenu()) return s ? comandoMenu(s) : undefined;
    // Enter on the empty field confirms a pending resignation and does nothing else.
    if (!s && pendente.chave && Date.now() - pendente.em <= 10000) { const f = pendente.acao; pendente = { chave: '', em: 0 }; return f(); }
    if (!s && saindo && Date.now() - saindo <= 10000) return comandoCorrida('exit');
    if (!s && pedindoEmpate && Date.now() - pedindoEmpate <= 10000) return empate();
    if (!s && desistir && Date.now() - desistir <= 10000) return desistencia();
    if (!s) return emOnline() && premoveMarcado(G()) ? cancelarPremove() : undefined;
    const g = G(); if (!g) return falar(t().semTab);
    const fen = g.getFEN(), [c0, a, resto] = s.split(/\s+/), c = c0.toLowerCase(), so = !a;
    if (c !== 'resign' && c !== 'desistir' && c !== 'abandonar') desistir = 0;
    if (c !== 'exit' && c !== 'resign') saindo = 0;
    if (c !== pendente.chave) pendente = { chave: '', em: 0 };
    if (c !== 'draw') pedindoEmpate = 0;
    if (resto === undefined) {
      if (c === 'p' || c === 'piece') return falar(so || a.length === 1 ? XA.listarPecas(fen, a, cfg) : t().usoP);
      if (c === 's' || c === 'scan') return falar(/^[a-h1-8]$/i.test(a || '') ? XA.listarLinha(fen, a.toLowerCase(), cfg) : t().usoS);
      if (c === 'b' || c === 'board') {
        if (a && !/^[a-h][1-8]$/i.test(a)) return falar(t().casaInv);
        return ir(a ? a.toLowerCase() : casaFoco);
      }
      if (c === 'lang' && OPCOES.lingua.includes(a)) return mudar('lingua', a);
    }
    if (so && c === 'coach') return emProblema() || emCorrida() || jogando(g) ? falar(t().soDepois) : falar(textoTreinador() ? fmt(t().coachDiz, textoTreinador()) : t().coachNada);
    if (so && (c === 'notices' || c === 'dismiss')) return comandoAviso(c);
    if (c === 'buttons' || (c === 'press' && a)) return comandoBotoes(c, a);
    if (RE_MAIS_CMD.test(c) && !a && pagina.itens.length && !jogando(G())) return maisLista();
    if (emArena() && comandoArena(c)) return;
    if (emCorrida() && comandoCorrida(c, a)) return;
    if (c === 'pgn' || c === 'fen') return exportar(c, a);
    if (c === 'challenge' || c === 'friend') return navegar('challenge', a);
    if (so && c === 'link' && !noSaguao(g)) return falar(jogando(g) ? t().navJogo : t().oSoSaguao);
    if (emLivre() && c === 'load') return carregar(s.slice(c0.length).trim());
    if (emLivre() && so && c === 'new') { achar(/^(nova an.lise|nuevo an.lisis|new analysis)/i)?.click(); return falar(t().lInicio); }
    if (assistindo(g) || terminadaDeOutros(g)) {
      if (['coach', 'rating', 'revanche', 'revancha', 'friend', 'event', 'close', 'join', 'accept', 'decline', 'yes', 'no', 'sim', 'não', 'resign', 'desistir', 'abandonar', 'draw', 'takeback', 'voltar', 'deshacer', 'abort', 'new', 'rematch', 'time', 'play', 'link', 'cancel', 'casual', 'rated'].includes(c)) return falar(t().asNaoServe);
      // The site shows its engine in broadcasts. Not while the player has a game of their own.
      if (emEvento() && ['eval', 'best', 'lines', 'line', 'engine'].includes(c)) return jogoAberto ? falar(t().aBloq) : void comandoAnalise(c, a);
    }
    if (so && RESPOSTAS.includes(c)) return responder(c);
    if (so && Object.hasOwn(NAVEGA, c)) return navegar(NAVEGA[c]);
    // After a game, "play" goes to the lobby.
    if (so && c === 'play' && ['fim', 'fora'].includes(area())) return navegar('lobby');
    if (emRevisao()) {
      // Without a new game button on this screen, go to the lobby.
      if (c === 'new') return achar(RE.novo) ? void clicarBotao(RE.novo) : navegar('lobby');
      if (c === 'analysis' && emAnalise()) return falar(textoEstado());
      if (c === 'review' && !emAnalise()) return falar(textoEstado());
      if (c === 'stats') return estatisticas();
      if (c === 'errors') return erros();
      if (c === 'analysis') return void clicarBotao(RE.irAnalise);
      if (c === 'review') { querRevisao = Date.now(); return void clicarBotao(RE.irRevisao); }
      if (['eval', 'best', 'lines', 'line', 'engine', 'main'].includes(c)) return emAnalise() ? void comandoAnalise(c, a) : falar(t().aSo);
      if (['prev', 'next', 'first', 'end'].includes(c)) return passo(c);
      if (c === 'play' || c === 'start') { const b = primario(); return b ? void b.click() : falar(t().semBotao); }
    } else if (c === 'stats') return falar(t().rSo);
    else if (['eval', 'best', 'lines', 'line', 'engine', 'main', 'errors'].includes(c)) return falar(t().aSo);
    else if (so && (c === 'review' || c === 'analysis')) return abrirAnalise(c);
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
    if (c === 'help' && a === 'all') { mostrarAjuda('tudo'); return partes.ajudaT.focus(); }
    if (so) switch (c) {
      case 'l': case 'last': return falar(ultimo());
      case 'c': case 'clock': return falar(relogios());
      case 'o':
        if (assistindo(g) || terminadaDeOutros(g)) return falar(['w', 'b'].map(k => `${k === 'w' ? t().brancas : t().pretas}: ${nomeDe(k)} ${(document.getElementById('board-layout-player-' + ladoDe(k))?.innerText.match(/\b[1-3]\d{3}\b|\b\d{3}\b(?!:)/) || [''])[0]}`.trim()).join('. '));
        return falar(oponente());
      case 'rating': return falar(textoRatings());
      case 'm': case 'moves': return falar((g.getHistorySANs() || []).map((x, i, h) => XA.falarLance({ san: x }, cfg) + (emRevisao() && h.length === partida.length && nomeClasse(i) ? ': ' + nomeClasse(i) : '')).join('; ') || t().semLances);
      case 't': return falar(situacao());
      case 'r': case 'result': return falar(acabou(g) ? resultado() : situacao());
      case 'prev': case 'anterior': return rever('prev');
      case 'next': case 'proximo': case 'próximo': case 'siguiente': return rever('next');
      // After a tournament game: its next game. next stays for the moves.
      case 'continue': case 'continuar':
        if (acabou(g) && botaoProxArena()) { botaoProxArena().click(); return falar(t().arProx); }
        return falar(acabou(g) ? t().arSemProx : situacao());
      case 'first': return rever('first');
      case 'end': return rever('end');
      case 'takeback': case 'voltar': case 'deshacer':
        if (!jogando(g)) return falar(acabou(g) ? t().acabou : t().semPartida);
        return void (clicarBotao(RE.voltar) && falar(t().voltou));
      case 'resign': case 'desistir': case 'abandonar': return desistencia();
      case 'rematch': case 'revanche': case 'revancha': return jogando(g) ? falar(situacao()) : void clicarBotao(RE.revanche);
      case 'new': return noEscolher() ? falar(resumoEscolha()) : jogando(g) ? falar(situacao()) : void clicarBotao(RE.novo);
      case 'draw': case 'abort': return falar(t().soHumano);
      case 'config': partes.config.open = true; return document.getElementById('xa-cfg-lingua').focus();
      case 'help': case 'ajuda': case 'ayuda': case '?': mostrarAjuda(area()); return partes.ajudaT.focus();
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
    if (e.type === 'keydown' && e.altKey && e.shiftKey && e.code === 'KeyM' && painel && (permitido() || emMenu())) {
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
      Promise.resolve().then(() => comando(v)).catch(err => { console.error('[Chess Access]', err); falar(t().erro); });
    }
  }
  for (const tipo of ['keydown', 'keypress', 'keyup']) window.addEventListener(tipo, teclado, true);

  function vigiarAssistir(g) {
    const ve = assistindo(g), onde = location.pathname;
    if (!ve && A.onde !== onde) {
      // Opened when it was already over.
      if (terminadaDeOutros(g)) { if (A.fim !== onde) { A = { onde: '', n: 0, fim: onde }; falar(fmt(t().asFim, nomeDe('w'), nomeDe('b'), resultado())); motivoDoFim(); if (cfg.foco === 'sim') campo.focus(); } }
      else A = { onde: '', n: 0 };
      return;
    }
    const h = (g.getHistorySANs() || []).slice();
    if (ve && A.onde !== onde) {
      // The moves may still be loading: wait for them a little.
      if (!A.desde || A.pre !== onde) { A = { onde: '', n: 0, pre: onde, desde: Date.now() }; return; }
      if (!h.length && Date.now() - A.desde < 2500) return;
      A = { onde, n: h.length };
      falar(`${fmt(t().asInicio, nomeDe('w'), nomeDe('b'), fmt(t().asLances, Math.ceil(h.length / 2)))}${h.length ? '. ' + numerado(g.getLastMove?.() || { san: h[h.length - 1] }, h.length - 1) : ''}. ${situacao()}`);
      if (cfg.foco === 'sim') campo.focus();
      return;
    }
    if (A.onde !== onde) return;
    if (h.length > A.n) {
      // Variations opened by the player are not new moves of the game.
      const ult = g.getLastMove?.();
      if (!ult || ult.san === h[h.length - 1]) { for (let i = A.n; i < h.length; i++) falar(numerado(i === h.length - 1 && ult ? ult : { san: h[i] }, i)); A.n = h.length; }
    } else if (h.length < A.n && (g.getLastMove?.()?.san === h[h.length - 1])) A.n = h.length;
    if (!ve && acabou(g)) { A = { onde: '', n: 0, fim: onde }; falar(resultado()); motivoDoFim(); }
  }
  // Broadcast pages: games of the event if there are any, otherwise the events.
  function listaEventos() {
    const vistos = new Set(), jogos = [], evs = [];
    for (const a of document.querySelectorAll('a[href]')) {
      if (painel?.contains(a)) continue;
      let u; try { u = new URL(a.href); } catch { continue; }
      if (u.origin !== location.origin || vistos.has(u.pathname)) continue;
      const pe = XA.partidaEvento(u.pathname), tx = a.innerText.replace(/\s+/g, ' ').trim();
      if (pe) { vistos.add(u.pathname); jogos.push({ link: u.pathname, texto: `${pe.nomes}, ${fmt(t().evRodada, pe.rodada)}, ${tx.slice(0, 40) || t().evAndamento}` }); continue; }
      const m = u.pathname.match(/^((?:\/[a-z]{2}(?:-[A-Z]{2})?)?\/events)\/(info\/)?([\w-]+)(\/games)?\/?$/);
      if (m && m[3] !== 'current' && m[3] !== 'info' && tx) { const l = `${m[1].replace(/^\/[a-z]{2}(-[A-Z]{2})?(?=\/events)/, '')}/info/${m[3]}/games`; if (!vistos.has(l)) { vistos.add(l); evs.push({ link: l, texto: tx.slice(0, 90) }); } }
    }
    return jogos.length ? { tipo: 'jogos', l: jogos } : { tipo: 'eventos', l: evs };
  }
  function comandoEvento(c) {
    const { tipo, l } = listaEventos();
    if (c === 'list') {
      if (!l.length) { falar(t().evNada); return true; }
      falar(fmt(tipo === 'jogos' ? t().evJogos : t().evEventos, l.length));
      const fala = ls => ls.map((x, i) => `${i + 1}: ${x.texto}`);
      lerLista(fala(l), () => fala(listaEventos().l));
      return true;
    }
    if (/^\d+$/.test(c)) {
      const x = l[+c - 1];
      if (!x) { falar(t().evNada); return true; }
      try { sessionStorage.setItem('xa-foco', String(Date.now())); } catch { /* the focus just will not follow */ }
      falar(fmt(t().navIndo, x.texto)); setTimeout(() => location.assign(x.link), 350);
      return true;
    }
    return false;
  }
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
      const linha = linhaAtual(g), ultCor = g.getLastMove()?.color || 3 - vezDe(g);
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
    const ativo = document.activeElement;
    if (painel?.isConnected) {
      // Focus on the page itself after a rebuild does not count as the player leaving the field.
      if (ativo === campo) { focoNoCampo = true; perdeuEm = 0; }
      else if (ativo && ativo !== document.body) focoNoCampo = false;
      else if (focoNoCampo && !perdeuEm) perdeuEm = Date.now();
    } else if (painel && painel.classList.contains('menu') === emMenu() && (emMenu() || (permitido() && G()?.getFEN))) {
      // The site replaced the page content: put the same panel back, with what was typed.
      document.body.prepend(painel);
      if (focoNoCampo) campo.focus();
    }
    if (painel && Date.now() - tAvisos > 250) { tAvisos = Date.now(); vigiarAvisos(); vigiarPropostas(); }
    if ((emRevisao() || emEvento()) && Date.now() - tTrava > 400) { tTrava = Date.now(); verTrava(); }
    if (!emRevisao() && !emEvento()) { jogoAberto = true; travaVista = false; }
    if (!emCorrida()) K.fase = '';
    // Once a game starts on a link's page, it stays a game page until the player leaves it.
    if (jogoLink && jogoLink !== location.pathname) jogoLink = '';
    if (!jogoLink && XA.ehMenu(location.pathname) && jogoNoLink()) jogoLink = location.pathname;
    const deJogo = !XA.ehMenu(location.pathname) && (emEvento() || emOnline() || emProblema() || emCorrida() || /\/play\/computer\b/.test(location.pathname));
    if (deJogo && !G()?.getFEN) { semTabDesde = semTabDesde || Date.now(); semTabuleiro = Date.now() - semTabDesde > 1500; }
    else { semTabDesde = 0; semTabuleiro = false; }
    // Pages without a game: a menu to get around by typing.
    if (emMenu()) {
      if (painel && !painel.classList.contains('menu')) { painel.remove(); painel = null; eraJogo = eraEscolha = eraSaguao = false; eraRevisao = ''; premove = sujeira = null; P = { e: '', fen: '', base: 0, sans: [] }; }
      if (!painel || !painel.isConnected) { criar(); paginaVista = ''; return; }
      if (paginaVista !== location.pathname) {
        const primeira = !saudou;
        paginaVista = location.pathname; saudou = true;
        por(partes.estado, nomePagina());
        mostrarAjuda(area());
        if (primeira) falar(fmt(t().pronto, VERSAO));
        // Only the entry pages take the focus: on the others the player came to read the page.
        if (emRevisao()) falar(t().aBloq);
        if (!XA.ehEntrada(location.pathname) && (semTabuleiro || XA.podeTerJogo(location.pathname))) { falar(fmt(t().menuOutra, nomePagina())); if (cfg.foco === 'sim') campo.focus(); }
        if (emEventos()) falar(fmt(t().evInicio, nomePagina()));
        if (XA.ehEntrada(location.pathname)) { falar(fmt(t().menuInicio, nomePagina())); if (cfg.foco === 'sim') campo.focus(); }
      }
      return;
    }
    paginaVista = '';
    if (painel?.classList.contains('menu')) { painel.remove(); painel = null; }
    const g = permitido() ? G() : null;
    segurarTrava(!!g && !emProblema() && jogando(g));
    if (!g?.getFEN) { if (painel) { painel.remove(); painel = null; eraJogo = false; saudou = false; } return; }
    if (!painel || !painel.isConnected) { criar(); return; } // the live region must exist before speaking
    if (!saudou) { saudou = true; falar(fmt(t().pronto, VERSAO)); }
    if (emProblema() !== eraProblema) { eraProblema = emProblema(); eraJogo = eraEscolha = false; origem = null; P = { e: '', fen: '', base: 0, sans: [] }; }
    const joga = !emProblema() && !emCorrida() && jogando(g);
    // When the game ends the site clears the player's color; keep the last known one.
    const cor = g.getPlayingAs?.();
    if (cor) minhaCor = cor;
    const lado = minhaCor || (g.getOptions?.().flipped ? 2 : 1);
    if (lado !== ultimaCorMontada) { ultimaCorMontada = lado; virado = null; montar(); }
    const tela = !emRevisao() ? '' : emAnalise() ? 'analise' : 'revisao';
    if (tela) {
      // The longest line seen that ends with the game's last move is the game itself.
      const h = g.getHistorySANs() || [];
      if (h.length && h[h.length - 1] === g.getLastMove?.()?.san && h.length >= partida.length) { if (h.join() !== partida.join()) classes = []; partida = h.slice(); }
    } else { partida = []; classes = []; }
    if (querRevisao === null) {
      try { querRevisao = +sessionStorage.getItem('xa-review') || 0; sessionStorage.removeItem('xa-review'); } catch { querRevisao = 0; }
      if (Date.now() - querRevisao > 30000) querRevisao = 0; else querRevisao = Date.now();
    }
    if (tela === 'revisao') querRevisao = 0;
    // The review was asked for. If after a while the site still shows the analysis, say why.
    if (querRevisao && tela === 'analise') {
      if (Date.now() - querRevisao < 4000) { if (tela !== eraRevisao) return; }
      else { querRevisao = 0; falar(t().revNao); }
    }
    if (tela && tela !== eraRevisao) { falar(emLivre() ? t().lInicio : fmt(tela === 'analise' ? t().aInicio : t().rInicio, resultado())); if (cfg.foco === 'sim') campo.focus(); }
    eraRevisao = tela;
    const saguao = noSaguao(g);
    if (querSaguao === null) {
      try { querSaguao = Date.now() - (+sessionStorage.getItem('xa-saguao') || 0) < 20000; sessionStorage.removeItem('xa-saguao'); } catch { querSaguao = false; }
      if (querSaguao) querSaguao = Date.now();
    }
    if (querSaguao && Date.now() - querSaguao > 8000) querSaguao = false;
    if (querSaguao && !joga && emArena() && (botaoArena(RE_ENTRAR) || botaoArena(RE_SAIR) || botaoArena(RE_PROX))) {
      querSaguao = false;
      // Leaves the tournament tab only if the player is not in it.
      if (botaoArena(RE_ENTRAR) && abaNova()) { falar(t().arReabriu); abaNova().click(); return; }
      falar(t().arInscrito);
    }
    vigiarAssistir(g);
    const arena = emArena() && !joga && !querSaguao ? location.pathname : '';
    if (arena && !eraArena && !eraJogo && !textoArena() && Date.now() - (tArena = tArena || Date.now()) < 5000) { eraArena = ''; } else {
    if (arena && !eraArena && !eraJogo) { falar(`${t().locais.arena}. ${textoArena()}`); if (cfg.foco === 'sim') campo.focus(); }
    if (!querSaguao || !emArena()) eraArena = emArena() ? location.pathname : '';
    tArena = 0;
    }
    const pers = saguao && personalizado();
    if (saguao && (!eraSaguao || pers !== eraPers)) { falar(textoSaguao()); if (cfg.foco === 'sim') campo.focus(); }
    eraSaguao = saguao; eraPers = pers;
    if (emCorrida()) vigiarCorrida(g);
    else if (emProblema()) vigiarProblema(g);
    else if (joga && !eraJogo) {
      linkAberto = 0;
      sans = (g.getHistorySANs() || []).slice();
      ratingInicial = rating('bottom')?.valor || 0;
      origem = null;
      log.replaceChildren();
      const lado = (minhaCor === 1 ? t().brancas : t().pretas).toLowerCase();
      // The opponent's name may not be there yet: start without it and say it when it comes.
      falar(`${nomeProvisorio() ? fmt(t().inicioSem, lado) : fmt(t().inicio, oponente(), lado)}. ${situacao()}`);
      if (nomeProvisorio()) esperarAte(() => !nomeProvisorio() || !jogando(G()), 5000).then(ok => { if (ok && jogando(G()) && !nomeProvisorio()) falar(fmt(t().inicioNome, oponente())); });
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
      // The site drops a premove that became impossible.
      if (premove && vezDe(g) === minhaCor && agora.length > sans.length) {
        const n = agora.length;
        setTimeout(() => { if (premove && jogando(G()) && (G().getHistorySANs() || []).length === n && !premoveMarcado(G())) { premove = null; falar(t().preFalhou); } }, 1200);
      } else if (premove && agora.length > sans.length) premove = null;
      sans = agora;
      if (!joga) premove = sujeira = null;
      if (!joga) { origem = null; falar(resultado()); motivoDoFim(); treinadorNoFim(); pendente = { chave: '', em: 0 }; if (emOnline()) ratingDoFim(); if (emArena()) setTimeout(() => { if (emArena() && !jogando(G())) falar(textoArena()); }, 2500); }
    }
    const escolhendo = !emProblema() && !emCorrida() && noEscolher();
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
  setInterval(() => { try { vigiar(); } catch (e) { console.error('[Chess Access]', e); } }, 80);
})();
