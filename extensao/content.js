(function () {
  'use strict';
  if (window.__xaCarregado) return;
  window.__xaCarregado = true;
  const XA = window.XA;
  // TRAVA: só partidas contra bots, até haver autorização do chess.com.
  const permitido = () => /^\/([a-z]{2}(-[A-Z]{2})?\/)?play\/computer\b/.test(location.pathname);
  const guardado = (k, v) => { try { if (v === undefined) return localStorage.getItem('xa-' + k); localStorage.setItem('xa-' + k, v); } catch { return null; } };

  let idioma = guardado('idioma') || 'en';
  let painel, campo, log, tab, botoes = {};
  let casaFoco = 'e4', origem = null, virado = null, ocupado = false, desistir = 0;
  let sans = [], fenVisto = '', eraJogo = false, saudou = false, corVista = 0;
  let varre = { chave: '', i: -1 }, tRever = 0;

  const board = () => document.querySelector('wc-chess-board');
  const G = () => board()?.game;
  const el = (t, p, ...f) => { const e = Object.assign(document.createElement(t), p); e.append(...f); return e; };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const jogando = g => !!g && g.getMode?.().name === 'playing' && !g.isGameOver();

  // Cada mensagem é um nó novo, para ser lida mesmo quando o texto se repete.
  function falar(t) {
    if (!log || !t) return;
    log.append(el('div', { textContent: t }));
    while (log.childElementCount > 30) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function criar() {
    log = el('div', { id: 'xa-log' });
    log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite'); log.setAttribute('aria-relevant', 'additions');
    campo = el('input', { id: 'xa-campo', type: 'text', autocomplete: 'off', spellcheck: false });
    const rot = el('label', { htmlFor: 'xa-campo', textContent: 'Seu lance ou comando ' });
    const sel = el('select', { id: 'xa-idioma' }, el('option', { value: 'en', textContent: 'Inglês: K Q R B N' }), el('option', { value: 'pt', textContent: 'Português: R D T B C' }));
    sel.value = idioma;
    sel.onchange = () => { idioma = sel.value; guardado('idioma', idioma); };
    tab = el('div', { id: 'xa-tab' });
    tab.setAttribute('role', 'application'); tab.setAttribute('aria-label', 'Tabuleiro');
    painel = el('section', { id: 'xa-painel' }, el('h2', { textContent: 'Xadrez acessível' }), rot, campo,
      el('h3', { textContent: 'Mensagens' }), log, el('h3', { textContent: 'Tabuleiro' }), tab,
      el('h3', { textContent: 'Configurações' }), el('label', { htmlFor: 'xa-idioma', textContent: 'Letras das peças ' }), sel);
    painel.setAttribute('aria-label', 'Xadrez acessível');
    document.body.prepend(painel);
    montar();
  }

  function montar() {
    tab.replaceChildren(); botoes = {};
    const inv = virado === null ? G()?.getPlayingAs?.() === 2 : virado;
    for (let l = 0; l < 8; l++) for (let c = 0; c < 8; c++) {
      const q = XA.COLUNAS[inv ? 7 - c : c] + (inv ? l + 1 : 8 - l);
      const b = el('button', { type: 'button', tabIndex: q === casaFoco ? 0 : -1 });
      if ((l + c) % 2) b.className = 'esc';
      b.onfocus = () => { if (casaFoco !== q) { botoes[casaFoco].tabIndex = -1; casaFoco = q; } b.tabIndex = 0; };
      b.onclick = () => escolher(q);
      botoes[q] = b; tab.append(b);
    }
    tab.dataset.inv = inv ? '1' : '';
    pintar();
  }

  function pintar() {
    const g = G(); if (!g) return;
    const casas = XA.lerFen(g.getFEN());
    const FIG = { wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔', bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚' };
    for (const q in botoes) {
      const p = casas[q], b = botoes[q];
      const rotulo = q + (p ? ' ' + XA.descrever(p) : '') + (q === origem ? ', selecionada' : '');
      if (b.getAttribute('aria-label') !== rotulo) b.setAttribute('aria-label', rotulo);
      const txt = p ? FIG[p.c + p.t] : '';
      if (b.textContent !== txt) b.textContent = txt;
      b.classList.toggle('sel', q === origem);
    }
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
    if (ocupado) return falar('Aguarde');
    if (!permitido() || !jogando(g)) return falar('Não há partida em andamento');
    if (l.promotion && l.promotion !== 'q' && g.getOptions().autoPromote) return falar('Desative a promoção automática para dama nas configurações do site');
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
      if (g.getFEN() === antes) falar('O site não aceitou o lance');
      else origem = null;
    } finally { ocupado = false; pintar(); }
  }

  function minhaVez(g) {
    if (!jogando(g)) { falar('Não há partida em andamento'); return false; }
    if (!g.isAtEndOfLine()) { g.selectLineEnd(); pintar(); falar('Você estava revendo lances. Voltei à posição atual, tente de novo'); return false; }
    if (g.getTurn() !== g.getPlayingAs()) { falar('Não é sua vez'); return false; }
    return true;
  }

  function tentar(txt) {
    const g = G();
    if (!minhaVez(g)) return;
    const r = XA.acharLance(txt, g.getLegalMoves(), idioma);
    if (r.erro) falar(r.erro); else return jogar(r.lance);
  }

  function escolher(q) {
    const g = G();
    if (!minhaVez(g)) return;
    const p = XA.lerFen(g.getFEN())[q], minha = g.getPlayingAs() === 1 ? 'w' : 'b';
    if (p && p.c === minha) {
      if (origem === q) { origem = null; falar('Seleção cancelada'); }
      else { origem = q; falar(`Seleção: ${XA.descrever(p)} em ${q}`); }
      return pintar();
    }
    if (!origem) return falar('Nenhuma peça sua selecionada');
    const l = g.getLegalMoves().find(x => x.from === origem && x.to === q && (!x.promotion || x.promotion === 'q'));
    if (!l) return falar('Lance ilegal');
    jogar(l);
  }

  function ultimo() {
    const l = G()?.getLastMove?.();
    return l ? `${l.color === 1 ? 'Brancas' : 'Pretas'}: ${XA.falarSan(l.san)}` : 'Início da partida';
  }
  const areaTexto = (lado, seletor) => [...document.querySelectorAll(`#board-layout-player-${lado} ${seletor}`)].map(e => e.innerText.trim()).filter(Boolean)[0] || '';
  function relogios() {
    const ler = l => (areaTexto(l, '[class*="clock"]').match(/\d+(:\d+)+(\.\d)?/) || [''])[0];
    const eu = ler('bottom'), ele = ler('top');
    return eu || ele ? `Você ${eu || 'sem tempo'}. Oponente ${ele || 'sem tempo'}` : 'Partida sem relógio';
  }
  const oponente = () => `${areaTexto('top', '[class*="username"]') || 'desconhecido'} ${areaTexto('top', '[class*="rating"]').replace(/[()]/g, '')}`.trim();

  function clicarBotao(re) {
    const b = [...document.querySelectorAll('#board-layout-sidebar button')].find(x => re.test(x.getAttribute('aria-label') || x.innerText.trim()));
    if (!b) { falar('Botão não encontrado nesta tela'); return false; }
    b.click(); return true;
  }
  function desistencia() {
    if (!jogando(G())) return falar('Não há partida em andamento');
    if (Date.now() - desistir > 10000) { desistir = Date.now(); return falar('Para desistir, digite resign de novo em até 10 segundos'); }
    desistir = 0;
    if (clicarBotao(/^(desistir|resign)$/i)) falar('Pedido de desistência enviado. Se o site pedir confirmação, procure o botão na página');
  }

  const AJUDA = 'Lances: e4, Nf3, e2e4, O-O, a8=Q. Comandos: l último lance, c relógios, o oponente, p e letra para peças, maiúscula brancas, p A todas as brancas, s e coluna ou fileira, b tabuleiro, b e casa, m lances jogados, t de quem é a vez, takeback, resign, lang pt ou lang en';
  function comando(bruto) {
    const s = bruto.trim(); if (!s) return;
    const g = G(); if (!g) return falar('Tabuleiro não encontrado');
    const fen = g.getFEN(), partes = s.split(/\s+/), c = partes[0].toLowerCase(), a = partes[1], so = partes.length === 1;
    if (c !== 'resign' && c !== 'desistir') desistir = 0;
    if (so && (c === 'l' || c === 'last')) return falar(ultimo());
    if (so && (c === 'c' || c === 'clock')) return falar(relogios());
    if (so && c === 'o') return falar(oponente());
    if (c === 'p' || c === 'piece') return falar(a && a.length === 1 ? XA.listarPecas(fen, a, idioma) : 'Use p e a letra da peça');
    if (c === 's' || c === 'scan') return falar(/^[a-h1-8]$/i.test(a || '') ? XA.listarLinha(fen, a.toLowerCase()) : 'Use s e uma coluna ou fileira');
    if (c === 'b' || c === 'board') {
      if (a && !/^[a-h][1-8]$/i.test(a)) return falar('Casa inválida');
      return ir(a ? a.toLowerCase() : casaFoco);
    }
    if (c === 'm') return falar((g.getHistorySANs() || []).map(XA.falarSan).join('; ') || 'Nenhum lance');
    if (c === 't') return falar(!jogando(g) ? 'Não há partida em andamento' : g.getTurn() === g.getPlayingAs() ? 'Sua vez' : 'Vez do oponente');
    if (c === 'takeback' || c === 'voltar') return void (clicarBotao(/^(desfazer|undo|takeback)$/i) && falar('Pedido para voltar enviado'));
    if (c === 'resign' || c === 'desistir') return desistencia();
    if (c === 'draw' || c === 'abort') return falar('Não disponível contra bots');
    if (c === 'lang') {
      if (a !== 'pt' && a !== 'en') return falar('Use lang pt ou lang en');
      idioma = a; guardado('idioma', a); painel.querySelector('#xa-idioma').value = a;
      return falar(a === 'pt' ? 'Peças em português' : 'Peças em inglês');
    }
    if (c === 'help' || c === 'ajuda' || c === '?') return falar(AJUDA);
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
      falar(XA.raio(fen, q, e.altKey, e.shiftKey ? 3 - varre.i : varre.i, inv)); return true;
    }
    if (e.altKey) return false;
    if (setas[k]) {
      const s = inv ? -1 : 1; f += setas[k][0] * s; n += setas[k][1] * s;
      if (f < 0 || f > 7 || n < 1 || n > 8) falar('Borda'); else ir(XA.COLUNAS[f] + n);
      return true;
    }
    if (/^Digit[1-8]$/.test(e.code)) { const d = +e.code[5]; ir(e.shiftKey ? XA.COLUNAS[d - 1] + n : q[0] + d); return true; }
    if (e.shiftKey && (kk === 'a' || kk === 'd')) {
      if (kk === 'a') g.moveBackward(); else g.moveForward();
      clearTimeout(tRever); tRever = setTimeout(() => { pintar(); falar(ultimo()); }, 150); return true;
    }
    if (kk.length === 1 && 'kqrbnp'.includes(kk)) {
      const casas = XA.lerFen(fen), ordem = Object.keys(botoes).sort();
      if (e.shiftKey) ordem.reverse();
      const i = ordem.indexOf(q), alvo = ordem.slice(i + 1).concat(ordem.slice(0, i)).find(x => casas[x]?.t === kk);
      if (alvo) ir(alvo); else falar('Nenhuma outra');
      return true;
    }
    if (kk === 'm') {
      const de = origem || q;
      const todos = g.getLegalMoves().filter(l => l.from === de && (!l.promotion || l.promotion === 'q') && (!e.shiftKey || l.captured));
      falar(todos.map(l => l.to + (l.captured ? ' captura ' + XA.NOMES[l.captured][0] : '')).join(', ') || 'Nenhum lance'); return true;
    }
    if (k === ' ' || k === 'Enter') { if (!e.repeat) escolher(q); return true; }
    if (k === 'Escape' && origem) { origem = null; pintar(); falar('Seleção cancelada'); return true; }
    const acoes = {
      i: () => campo.focus(), o: () => falar(q + ' ' + XA.descrever(XA.lerFen(fen)[q])),
      l: () => falar(ultimo()), t: () => falar(relogios()), f: () => { virado = !inv; montar(); falar('Tabuleiro virado'); ir(q); },
      c: () => {
        const l = g.getLastMove(), m = l && l.san.match(/x([a-h][1-8])/);
        if (!m) return falar('Sem captura no último lance');
        const p = l.beforeFen && XA.lerFen(l.beforeFen)[m[1]];
        falar('Capturado: ' + (p ? XA.descrever(p) : 'peão, en passant'));
      }
    };
    if (!e.shiftKey && Object.hasOwn(acoes, kk)) { acoes[kk](); return true; }
    return false;
  }

  // Captura na window: impede que os atalhos do site recebam o que é digitado no painel.
  function teclado(e) {
    if (e.type === 'keydown' && e.altKey && e.shiftKey && e.code === 'KeyM' && painel && permitido()) {
      e.preventDefault(); e.stopImmediatePropagation(); campo.focus(); return;
    }
    if (!painel || !(e.target instanceof Node) || !painel.contains(e.target)) return;
    e.stopImmediatePropagation();
    if (tab.contains(e.target)) {
      // Evita o clique nativo do botão no keyup, que jogaria duas vezes.
      if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
      if (e.type === 'keydown' && teclaTabuleiro(e)) e.preventDefault();
    } else if (e.target === campo && e.type === 'keydown' && e.key === 'Enter') {
      e.preventDefault(); const v = campo.value; campo.value = '';
      Promise.resolve().then(() => comando(v)).catch(() => falar('Erro ao executar o comando'));
    }
  }
  for (const t of ['keydown', 'keypress', 'keyup']) window.addEventListener(t, teclado, true);

  function vigiar() {
    if (!document.body) return;
    const g = permitido() ? G() : null;
    if (!g?.getFEN) { if (painel) { painel.remove(); painel = null; eraJogo = false; saudou = false; } return; }
    if (!painel || !painel.isConnected) { criar(); return; } // a região viva precisa existir antes de falar
    if (!saudou) { saudou = true; falar('Xadrez acessível pronto. Alt Shift M vai ao campo de lances. Digite help para ajuda'); }
    const joga = jogando(g), cor = g.getPlayingAs?.() || 0;
    if (cor !== corVista) { corVista = cor; virado = null; montar(); }
    if (joga && !eraJogo) {
      sans = (g.getHistorySANs() || []).slice();
      origem = null;
      falar(`Partida contra ${oponente()}. Você joga de ${cor === 1 ? 'brancas' : 'pretas'}. ${g.getTurn() === cor ? 'Sua vez' : 'Vez do oponente'}`);
      if (sans.length) falar(ultimo());
      campo.focus();
    } else if (joga || eraJogo) {
      if (g.isAtEndOfLine()) {
        const agora = (g.getHistorySANs() || []).slice();
        const igual = sans.every((s, i) => agora[i] === s);
        if (igual && agora.length > sans.length) {
          const ult = g.getLastMove()?.color || (g.getTurn() === 1 ? 2 : 1);
          agora.slice(sans.length).forEach((s, i, arr) => {
            const c = (arr.length - 1 - i) % 2 ? 3 - ult : ult;
            falar((c === corVista ? 'Você: ' : 'Oponente: ') + XA.falarSan(s));
          });
        } else if (!igual) { origem = null; falar('Posição alterada. ' + ultimo()); }
        sans = agora;
      }
      if (!joga) {
        const r = g.getResult?.();
        falar({ '1-0': 'Fim de jogo: brancas venceram', '0-1': 'Fim de jogo: pretas venceram', '1/2-1/2': 'Fim de jogo: empate' }[r] || 'Partida encerrada ou pausada');
      }
    }
    eraJogo = joga;
    const fen = g.getFEN();
    if (fen !== fenVisto) { fenVisto = fen; pintar(); }
  }
  setInterval(() => { try { vigiar(); } catch (e) { console.error('[XadrezAcessivel]', e); } }, 200);
})();
