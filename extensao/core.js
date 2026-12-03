// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Lucas Nunes Costa
// Pure logic: no page access and no chess engine.
(function (raiz) {
  const { T, OPCOES } = typeof module !== 'undefined' ? require('./i18n.js') : raiz.XAI;
  const COLUNAS = 'abcdefgh';
  const NATO = ['alfa', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel'];
  const LETRAS = {
    en: { K: 'k', Q: 'q', R: 'r', B: 'b', N: 'n' },
    pt: { R: 'k', D: 'q', T: 'r', B: 'b', C: 'n' },
    es: { R: 'k', D: 'q', T: 'r', A: 'b', C: 'n' }
  };
  const tx = c => T[c.lingua] || T.en;

  function padrao(lingua) {
    const c = {};
    for (const k in OPCOES) c[k] = OPCOES[k][0];
    c.lingua = T[lingua] ? lingua : 'en';
    return c;
  }
  // Ignores unknown keys and values coming from storage.
  function validar(salvo, lingua) {
    const c = padrao(lingua);
    for (const k in OPCOES) if (salvo && OPCOES[k].includes(salvo[k])) c[k] = salvo[k];
    return c;
  }

  function lerFen(fen) {
    const casas = {};
    fen.split(' ')[0].split('/').forEach((linha, i) => {
      let f = 0;
      for (const ch of linha) {
        if (/\d/.test(ch)) { f += +ch; continue; }
        casas[COLUNAS[f++] + (8 - i)] = { t: ch.toLowerCase(), c: ch === ch.toLowerCase() ? 'b' : 'w' };
      }
    });
    return casas;
  }

  function coluna(l, c) {
    const i = COLUNAS.indexOf(l);
    return c.casas === 'ana' ? tx(c).ana[i] : c.casas === 'nato' ? NATO[i] : l;
  }
  const casa = (q, c) => c.casas === 'letra' ? q : `${coluna(q[0], c)} ${q[1]}`;

  function corNome(p, c) {
    if (c.lingua === 'en') return p.c === 'w' ? 'white' : 'black';
    const raizCor = c.lingua === 'es' ? (p.c === 'w' ? 'blanc' : 'negr') : (p.c === 'w' ? 'branc' : 'pret');
    return raizCor + ('rq'.includes(p.t) ? 'a' : 'o');
  }
  function descrever(p, c) {
    if (!p) return tx(c).vazia;
    const n = tx(c).pecas[p.t][0], k = corNome(p, c);
    return c.lingua === 'en' ? `${k} ${n}` : `${n} ${k}`;
  }
  // Text of a board square, according to the settings.
  function rotuloCasa(q, p, c) {
    const nome = casa(q, c);
    if (!p) return nome;
    const n = c.peca === 'nome' ? tx(c).pecas[p.t][0] : c.peca === 'maiuscula' && p.c === 'w' ? p.t.toUpperCase() : p.t;
    let r = n;
    if (c.cor === 'letra') r = `${p.c} ${n}`;
    else if (c.cor === 'nome') r = c.lingua === 'en' ? `${corNome(p, c)} ${n}` : `${n} ${corNome(p, c)}`;
    return c.posicao === 'antes' ? `${nome} ${r}` : c.posicao === 'depois' ? `${r} ${nome}` : r;
  }

  function falarSan(san, c) {
    const t = tx(c), fim = san.includes('#') ? ', ' + t.mate : san.includes('+') ? ', ' + t.xeque : '';
    const s = san.replace(/[+#!?]/g, '');
    if (s === 'O-O') return t.roqueP + fim;
    if (s === 'O-O-O') return t.roqueG + fim;
    const m = s.match(/^([KQRBN]?)([a-h]?)([1-8]?)(x?)([a-h][1-8])(?:=?([QRBN]))?$/);
    if (!m) return san;
    const origem = [m[2] && coluna(m[2], c), m[3]].filter(Boolean).join(' ');
    let r = t.pecas[(m[1] || 'p').toLowerCase()][0];
    if (origem) r += ' ' + origem;
    r += (m[4] ? ` ${t.captura} ` : ' ') + casa(m[5], c);
    if (m[6]) r += `, ${t.promove} ${t.pecas[m[6].toLowerCase()][0]}`;
    return r + fim;
  }

  // Coordinates of a move, comparing the position before and after it.
  function uci(antes, depois) {
    const a = lerFen(antes), d = lerFen(depois), cor = antes.split(' ')[1];
    const saiu = Object.keys(a).filter(q => a[q].c === cor && d[q]?.c !== cor);
    const entrou = Object.keys(d).filter(q => d[q].c === cor && a[q]?.c !== cor);
    const de = saiu.find(q => a[q].t === 'k') || saiu[0], para = entrou.find(q => d[q].t === 'k') || entrou[0];
    if (!de || !para) return '';
    return de + para + (a[de].t === 'p' && d[para].t !== 'p' ? d[para].t : '');
  }
  // move: { san, beforeFen, fen }
  function falarLance(l, c) {
    if (c.lances === 'san') return l.san;
    if (c.lances === 'uci') return (l.beforeFen && l.fen && uci(l.beforeFen, l.fen)) || l.san;
    return falarSan(l.san, c);
  }

  // Returns { lance } (move) or { erro } (error). Only accepts a move that is unique among the legal ones.
  function acharLance(texto, legais, c) {
    const t = tx(c), tab = LETRAS[c.letras], s = texto.trim().replace(/[+#!?\s]/g, '');
    const letras = Object.keys(tab).join('');
    const colidem = [...letras.toLowerCase()].filter(x => COLUNAS.includes(x)).join('');
    // Lowercase piece letter that is also a file: "bb5" can only be a piece.
    // "bc3" is a pawn move; if that pawn move does not exist, it is the piece.
    const dupla = s.match(new RegExp(`^([${colidem}])[x:]?([a-h])([1-8])$`));
    if (dupla) {
      const peao = dupla[1] !== dupla[2] && legais.some(l => l.piece === 'p' && l.from[0] === dupla[1] && l.to === dupla[2] + dupla[3]);
      if (!peao) return acharLance(s[0].toUpperCase() + s.slice(1), legais, c);
    }
    // Accepts O-O, 0-0, oo, 00 and the long castling equivalents.
    if (/^[O0](-?[O0]){1,2}$/i.test(s)) {
      const roque = Array(s.replace(/-/g, '').length).fill('O').join('-');
      const l = legais.find(x => x.san.replace(/[+#]/g, '') === roque);
      return l ? { lance: l } : { erro: t.semRoque };
    }
    const aceitas = letras + [...letras.toLowerCase()].filter(x => !COLUNAS.includes(x)).join('');
    const m = s.match(new RegExp(`^([${aceitas}]?)([a-h]?)([1-8]?)[x:]?([a-h][1-8])(?:=?([${letras + letras.toLowerCase()}]))?$`));
    if (!m) return { erro: t.invalido + texto };
    const letra = ch => tab[ch.toUpperCase()];
    const coord = !m[1] && m[2] && m[3];
    const promo = m[5] ? letra(m[5]) : null;
    let r = legais.filter(l => l.to === m[4] &&
      (!m[2] || l.from[0] === m[2]) && (!m[3] || l.from[1] === m[3]) &&
      (coord || l.piece === (m[1] ? letra(m[1]) : 'p')) &&
      (m[1] || m[2] || l.piece !== 'p' || l.from[0] === l.to[0]));
    const promove = r.some(l => l.promotion);
    if (promo && !promove) return { erro: t.ilegal + texto };
    if (promove) r = r.filter(l => l.promotion === (promo || 'q'));
    if (!r.length) return { erro: t.ilegal + texto };
    if (r.length > 1) return { erro: t.ambiguo + r.map(l => l.from + l.to).join(` ${t.ou} `) };
    return { lance: r[0] };
  }

  // Moves a piece could make after some unknown opponent move. With "livre", blockers are ignored.
  function pseudo(fen, cor, livre) {
    const casas = lerFen(fen), r = [], fr = cor === 'w' ? 1 : -1, base = cor === 'w' ? '1' : '8';
    const dentro = (f, n) => f >= 0 && f < 8 && n >= 1 && n <= 8;
    const DIR = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
    DIR.q = DIR.k = [...DIR.b, ...DIR.r];
    DIR.n = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
    for (const from in casas) {
      const { t, c } = casas[from];
      if (c !== cor) continue;
      const f = COLUNAS.indexOf(from[0]), n = +from[1];
      const add = (to, san = '') => {
        if (t === 'p' && (to[1] === '8' || to[1] === '1')) for (const promotion of 'qrbn') r.push({ from, to, piece: t, san, promotion });
        else r.push({ from, to, piece: t, san });
      };
      if (t === 'p') {
        if (dentro(f, n + fr)) add(COLUNAS[f] + (n + fr));
        if (n === (cor === 'w' ? 2 : 7) && (livre || !casas[COLUNAS[f] + (n + fr)])) add(COLUNAS[f] + (n + 2 * fr));
        for (const d of [-1, 1]) if (dentro(f + d, n + fr)) add(COLUNAS[f + d] + (n + fr));
        continue;
      }
      for (const [df, dn] of DIR[t]) for (let k = 1; k === 1 || 'brq'.includes(t); k++) {
        const x = f + df * k, y = n + dn * k;
        if (!dentro(x, y)) break;
        add(COLUNAS[x] + y);
        if (!livre && casas[COLUNAS[x] + y]) break;
      }
      if (t === 'k' && from === 'e' + base) for (const [torre, para, san] of [['h', 'g', 'O-O'], ['a', 'c', 'O-O-O']]) {
        const p = casas[torre + base];
        if (p && p.t === 'r' && p.c === cor) add(para + base, san);
      }
    }
    return r;
  }
  // First what is possible now, then what may become possible. Never guesses between two pieces.
  function acharPremove(texto, fen, cor, c) {
    const r = acharLance(texto, pseudo(fen, cor, false), c);
    return r.lance || r.erro.startsWith(tx(c).ambiguo) ? r : acharLance(texto, pseudo(fen, cor, true), c);
  }

  // Pages without a game where the panel is just a menu of commands.
  const semLingua = caminho => caminho.replace(/^\/[a-z]{2}(-[A-Z]{2})?(?=\/|$)/, '') || '/';
  // A broadcast game: /events/<event>/<round>/<players>. Names come from the address.
  function partidaEvento(caminho) {
    const m = semLingua(caminho).match(/^\/events\/(?!info\/)([^/]+)\/([^/]+)\/([^/]+)\/?$/);
    if (!m) return null;
    let nomes = m[3];
    try { nomes = decodeURIComponent(nomes); } catch { /* keep as it is */ }
    return { rodada: m[2].replace(/^0+(?=\d)/, ''), nomes: nomes.split('-').map(x => x.replace(/_/g, ' ').trim()).join(' - ') };
  }
  // Every page without a board of its own gets the menu. Sign-in pages get nothing.
  const ehMenu = caminho => !/^\/events\/(?!info\/)[^/]+\/[^/]+\/[^/]+|^\/(play\/(online|computer|arena|tournament)|game|live\/game|analysis|puzzles\/(learning|rated|rush|battle))(\/|$)|^\/(login|login_and_go|register|signup|forgot|password|auth|oauth)/.test(semLingua(caminho));
  // Where a shared link may land: a game can start on these pages too.
  const podeTerJogo = caminho => /^\/(play|live|daily|challenge|invite|friend|c)(\/|$)/.test(semLingua(caminho)) && !/^\/play\/(coach|computer)(\/|$)/.test(semLingua(caminho));
  const ehEntrada = caminho => /^\/(home|play)?\/?$/.test(semLingua(caminho));

  // Clean PGN: headers and moves, without clocks, comments or drawings.
  function pgnLimpo(cab, sans) {
    const ordem = ['Event', 'Site', 'Date', 'Round', 'White', 'Black', 'Result'];
    const ks = [...ordem, ...Object.keys(cab).filter(k => !ordem.includes(k))].filter(k => cab[k] !== undefined && cab[k] !== '');
    const esc = v => String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const res = cab.Result || '*', linhas = [];
    let l = '';
    const pal = [];
    // A game may start from a position with Black to move.
    const fen = (cab.FEN || '').split(' '), preta = fen[1] === 'b' ? 1 : 0, n0 = parseInt(fen[5], 10) || 1;
    sans.forEach((s, i) => { const k = i + preta; if (!(k % 2)) pal.push(`${n0 + k / 2}.`); else if (!i) pal.push(`${n0}...`); pal.push(s); });
    for (const x of [...pal, res]) { if (l && l.length + 1 + x.length > 80) { linhas.push(l); l = x; } else l = l ? l + ' ' + x : x; }
    if (l) linhas.push(l);
    return ks.map(k => `[${k} "${esc(cab[k])}"]`).join('\n') + '\n\n' + linhas.join('\n') + '\n';
  }

  // Where "back" goes: from a finished game's analysis or review, to that game. Otherwise null.
  function paginaDaPartida(caminho) {
    const m = caminho.match(/^(\/[a-z]{2}(?:-[A-Z]{2})?)?\/analysis\/game\/(live|daily|computer)\/([\w-]+)/);
    return m && m[2] !== 'computer' ? `${m[1] || ''}/game/${m[2]}/${m[3]}` : null;
  }

  // The review and the analysis of a finished game have an address of their own.
  function paginaDaAnalise(caminho, tela) {
    const m = caminho.replace(/\/live\/game\//, '/game/live/').match(/^(\/[a-z]{2}(?:-[A-Z]{2})?)?\/game\/(?:(live|daily|computer)\/)?([\w-]+)\/?$/);
    return m ? `${m[1] || ''}/analysis/game/${m[2] || 'live'}/${m[3]}/${tela}` : null;
  }

  // The site's challenge link, as shown on its button. Anything else is refused.
  const linkDesafio = s => ((s || '').trim().match(/^https:\/\/link\.chess\.com\/play\/[\w-]+$/) || [''])[0];
  // "unterminated" and the like are what the site writes before it knows how the game ended.
  const motivoValido = s => !!s && s.length < 120 && !/n.o terminad|no terminad|sin terminar|unterminated|not terminated|in progress|em andamento/i.test(s);

  // Help by area. Entries are found by their command; "next#2" is the second "next" entry.
  const LANCES = ['e4', 'Nf3', 'e2e4', '00', '000', 'a8=Q'];
  const POS = ['m', 'p', 'p N', 'p n', 'p X', 'p x', 's e', 's 4', 'b', 'b e4'];
  const REVER = ['prev', 'next', 'first', 'end'];
  const AREAS = {
    saguao: ['event', 'close', 'link', 'friend nome', 'time 5+3', 'time 30s', 'time 45+30', 'time', 'play', 'casual', 'rated', 'cancel', 'yes', 'no', 'rating'],
    escolha: ['play', 'bot', 'bot june', 'time', 'time 10', 'time 15+10', 'time 0', 'color w', 'color b', 'color r'],
    bot: [...LANCES, 'l', 'c', 'o', 't', ...POS, ...REVER, 'takeback', 'resign'],
    online: [...LANCES, 'premove', 'l', 'c', 'o', 'rating', 't', ...POS, ...REVER, 'cancel', 'draw', 'yes', 'no', 'takeback', 'abort', 'resign'],
    fim: ['r', 'rating', 'continue', 'rematch', 'rematch swap', 'yes', 'no', 'new', 'coach', 'review', 'analysis', 'pgn', 'pgn full', 'fen', ...REVER, 'l', 'c', 'o', ...POS],
    tema: ['theme', 'theme garfo', 'play'],
    problema: [...LANCES, 'hint', 'v', 'retry', 'next#2', 'l', 't', ...POS],
    revisao: ['stats', 'errors', 'coach', 'play', 'next#3', 'prev', 'first', 'end', 'l', 'r', ...POS, 'analysis', 'pgn', 'pgn full', 'fen', 'new'],
    analise: ['eval', 'best', 'lines', 'line 2', 'errors', 'e4#2', 'main', 'engine', ...REVER, 'l', 'r', ...POS, 'review', 'pgn', 'pgn full', 'fen', 'new'],
    menu: ['play'],
    assistir: ['l', 'c#2', 'o#2', 't', 'r', ...POS, ...REVER, 'eval', 'best', 'lines', 'pgn', 'pgn full', 'fen'],
    assistida: ['r', 'l', 'c#2', 'o#2', ...POS, ...REVER, 'eval', 'best', 'lines', 'pgn', 'pgn full', 'fen'],
    eventos: ['list#2', '1'],
    arena: ['join', 'clock', 'standings', 'details', 'next#4', 'leave', 'close', 'r', 'l', ...POS, 'pgn', 'pgn full', 'fen'],
    torneios: ['list', '1', 'play'],
    corridaInicio: ['rush 3', 'rush 5', 'rush survival', 'play', 'score'],
    corrida: [...LANCES, 'score', 'clock', 'l', ...POS, 'exit'],
    livre: ['load', 'eval', 'best', 'lines', 'line 2', 'engine', 'e4#2', ...REVER, 'l', ...POS, 'fen', 'pgn', 'pgn full', 'new'],
    busca: ['cancel', 'rating'],
    fora: []
  };
  const NAV = ['back', 'lobby', 'computer', 'puzzles', 'home', 'profile', 'statistics', 'archive', 'friends', 'messages', 'tournaments', 'watch', 'rush', 'battle', 'free', 'challenge nome', 'settings'];
  const GERAL = ['notices', 'dismiss', 'config', 'help', 'help all', 'lang pt', 'lang es', 'lang en'];
  function ajuda(area, c) {
    const lista = tx(c).ajuda;
    if (!AREAS[area]) return lista;
    const chaves = T.pt.ajuda.map(x => x.split(': ')[0]);
    // No screen changes in the middle of a game.
    const nav = ['bot', 'online', 'busca', 'corrida'].includes(area) ? [] : NAV;
    return [...AREAS[area], ...nav, ...(nav.length ? ['buttons', 'press 2', 'more'] : []), ...GERAL].map(k => {
      const [nome, n] = k.split('#');
      let i = -1;
      for (let j = 0; j < (+n || 1); j++) i = chaves.indexOf(nome, i + 1);
      return lista[i];
    });
  }
  // The site marks each move with an icon; its color tells the classification. Unknown colors say nothing.
  const CORES = { '#26c2a3': 'brilhante', '#749bbf': 'otimo', '#d5a47d': 'livro', '#81b64c': 'melhor', '#95b776': 'bom', '#f7c631': 'imprecisao', '#ffa459': 'erro', '#ff7769': 'chance', '#fa412d': 'capivarada', '#008cd1': 'habilidade' };
  const RUINS = ['imprecisao', 'erro', 'chance', 'capivarada'];
  function classeDaCor(cor) {
    const m = (cor || '').match(/^rgba?\((\d+), *(\d+), *(\d+)/);
    const hex = m ? '#' + m.slice(1, 4).map(x => (+x).toString(16).padStart(2, '0')).join('') : (cor || '').trim().toLowerCase();
    return CORES[hex] || '';
  }

  // "+0.07", "-1.5", "0.00", "M3", "-M2": from White's point of view, as the site shows it.
  function falarNota(s, c) {
    const t = tx(c), x = (s || '').replace(/[\u2212\u2013]/g, '-').trim();
    const mate = x.match(/^([+-]?)M(\d+)$/i);
    if (mate) return t.aMate.replace('{0}', mate[2]).replace('{1}', (mate[1] === '-' ? t.pretas : t.brancas).toLowerCase());
    const n = x.match(/^([+-]?)(\d+(?:[.,]\d+)?)$/);
    if (!n) return x;
    if (!parseFloat(n[2].replace(',', '.'))) return t.aIgual;
    return t.aVant.replace('{0}', n[1] === '-' ? t.pretas : t.brancas).replace('{1}', t.ratMais.replace('{0}', n[2]));
  }

  // List of lines such as "knights: b1, g1" for one color.
  function pecasDaCor(fen, cor, c, tipos = 'kqrbnp') {
    const casas = lerFen(fen), r = [];
    for (const t of tipos) {
      const onde = Object.keys(casas).filter(q => casas[q].t === t && casas[q].c === cor).sort();
      if (onde.length) r.push(`${tx(c).pecas[t][onde.length > 1 ? 1 : 0]}: ${onde.map(q => casa(q, c)).join(', ')}`);
    }
    return r;
  }
  const lado = (cor, c) => cor === 'w' ? tx(c).brancas : tx(c).pretas;
  function listarPecas(fen, letra, c) {
    if (!letra) return ['w', 'b'].map(k => `${lado(k, c)}. ${pecasDaCor(fen, k, c).join('. ')}`).join('. ');
    const k = letra === letra.toUpperCase() ? 'w' : 'b', u = letra.toUpperCase();
    // "A" means all, as on Lichess; with Spanish letters "A" is a bishop (alfil), so "X" also means all.
    const bispo = c.letras === 'es' && u === 'A';
    const tipos = u === 'P' ? 'p' : bispo ? 'b' : u === 'A' || u === 'X' ? 'kqrbnp' : LETRAS[c.letras][u];
    if (!tipos) return tx(c).pecaDesc + letra;
    return `${lado(k, c)}. ${pecasDaCor(fen, k, c, tipos).join('. ') || tx(c).nenhuma}`;
  }

  function listarLinha(fen, alvo, c) {
    const casas = lerFen(fen);
    const qs = /\d/.test(alvo) ? [...COLUNAS].map(f => f + alvo) : [1, 2, 3, 4, 5, 6, 7, 8].map(n => alvo + n);
    return qs.filter(q => casas[q]).map(q => `${casa(q, c)} ${descrever(casas[q], c)}`).join(', ') || `${alvo}: ${tx(c).vazia}`;
  }

  const DIAG = [[1, 1], [1, -1], [-1, -1], [-1, 1]], RETO = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  function raio(fen, origem, reto, i, invertido, c) {
    const casas = lerFen(fen), [dx, dy] = (reto ? RETO : DIAG)[i], s = invertido ? -1 : 1;
    let f = COLUNAS.indexOf(origem[0]) + dx * s, n = +origem[1] + dy * s;
    const r = [];
    while (f >= 0 && f < 8 && n > 0 && n < 9) {
      const q = COLUNAS[f] + n;
      r.push(casas[q] ? `${casa(q, c)} ${descrever(casas[q], c)}` : casa(q, c));
      f += dx * s; n += dy * s;
    }
    return `${(reto ? tx(c).reto : tx(c).diag)[i]}: ${r.join(', ') || tx(c).borda}`;
  }

  // "10 min" and "10" become "10"; "15 + 10" and "15+10" become "15+10"; no digits (no clock) becomes "0".
  const tempo = s => /\d/.test(s) ? (s.match(/\d+(\s*[+|]\s*\d+)?/)[0]).replace(/\s/g, '').replace('|', '+') : '0';
  // Online time controls carry a unit: "5 + 3" is "5+3", "20 segs + 1" is "20s+1", "3 dias" is "3d".
  // "422.259 playing" starts with a digit too, so labels must look like a time control.
  const ehRitmo = s => /^\d+(:\d{1,2})?\s*(min|seg|sec|s\b|dia|día|day|d\b)[a-zí]*\.?(\s*[+|]\s*\d+)?$|^\d+(:\d{1,2})?\s*[+|]\s*\d+$/i.test(s.trim());
  function ritmo(s) {
    const m = s.trim().toLowerCase().match(/^(\d+)\s*([a-zí]*)\.?\s*(?:[+|]\s*(\d+))?/);
    if (!m) return '';
    const u = /^s/.test(m[2]) ? 's' : /^d/.test(m[2]) ? 'd' : '';
    return m[1] + u + (m[3] ? '+' + m[3] : '');
  }
  // Any clock as seconds and increment, typed ("45+30", "50", "30s", "1:30+1") or as the site shows it
  // ("45 + 30 (Rápido)", "50 min", "30 segs", "1:30 + 1"). Days are not a clock: null.
  function relogio(s) {
    const m = (s || '').replace(/\s*\(.*\)\s*$/, '').trim().toLowerCase().match(/^(\d+)(?::(\d{1,2}))?\s*(min[a-z]*|s(?:eg|ec)?[a-z]*)?\.?\s*(?:[+|]\s*(\d+))?$/);
    if (!m) return null;
    const seg = /^s/.test(m[3] || '') && !m[2] ? +m[1] : +m[1] * 60 + (+m[2] || 0);
    return seg > 0 ? { seg, inc: +m[4] || 0 } : null;
  }
  // "(628)" or "628 +228" becomes { valor: 628, dif: 228 }; dif is null when the site shows no change.
  function lerRating(nota, mudanca) {
    const v = (nota || '').match(/\d{2,4}/), d = (mudanca || '').replace(/[\u2212\u2013]/g, '-').match(/[+-]?\d+/);
    return v ? { valor: +v[0], dif: d ? +d[0] : null } : null;
  }
  function falarRating(r, c) {
    const t = tx(c);
    if (!r) return '';
    if (r.dif === null) return String(r.valor);
    if (!r.dif) return `${r.valor}, ${t.ratZero}`;
    // The site shows the new number next to the change: say the old one first, so it reads as a sum.
    return `${r.valor - r.dif} ${(r.dif > 0 ? t.ratMais : t.ratMenos).replace('{0}', Math.abs(r.dif))}, ${t.ratAgora.replace('{0}', r.valor)}`;
  }
  const nomeLimpo = s => s.replace(/-bot$/i, '').normalize('NFD').replace(/[^\w ]/g, '').trim().toLowerCase();
  // Index of the name that best matches what was typed, or -1.
  function acharNome(texto, nomes) {
    const x = nomeLimpo(texto), ns = nomes.map(nomeLimpo);
    if (!x) return -1;
    for (const f of [k => k === x, k => k.startsWith(x), k => k.includes(x)]) { const i = ns.findIndex(f); if (i >= 0) return i; }
    return -1;
  }

  const api = { partidaEvento, podeTerJogo, linkDesafio, motivoValido, paginaDaAnalise, pgnLimpo, ehMenu, ehEntrada, paginaDaPartida, classeDaCor, RUINS, AREAS, ajuda, falarNota, pseudo, acharPremove, lerRating, falarRating, ehRitmo, ritmo, relogio, tempo, acharNome, COLUNAS, tx, padrao, validar, lerFen, casa, coluna, descrever, rotuloCasa, falarSan, falarLance, uci, acharLance, pecasDaCor, lado, listarPecas, listarLinha, raio };
  if (typeof module !== 'undefined') module.exports = api; else raiz.XA = api;
})(typeof window !== 'undefined' ? window : globalThis);
