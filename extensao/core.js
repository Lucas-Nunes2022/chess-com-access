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
  const ehRitmo = s => /^\d+\s*(min|seg|sec|s\b|dia|día|day|d\b)[a-zí]*\.?(\s*[+|]\s*\d+)?$|^\d+\s*[+|]\s*\d+$/i.test(s.trim());
  function ritmo(s) {
    const m = s.trim().toLowerCase().match(/^(\d+)\s*([a-zí]*)\.?\s*(?:[+|]\s*(\d+))?/);
    if (!m) return '';
    const u = /^s/.test(m[2]) ? 's' : /^d/.test(m[2]) ? 'd' : '';
    return m[1] + u + (m[3] ? '+' + m[3] : '');
  }
  // "(628)" or "628 +228" becomes { valor: 628, dif: 228 }; dif is null when the site shows no change.
  function lerRating(nota, mudanca) {
    const v = (nota || '').match(/\d{2,4}/), d = (mudanca || '').replace(/[\u2212\u2013]/g, '-').match(/[+-]?\d+/);
    return v ? { valor: +v[0], dif: d ? +d[0] : null } : null;
  }
  function falarRating(r, c) {
    const t = tx(c);
    if (!r) return '';
    return r.valor + (r.dif === null ? '' : ', ' + (r.dif > 0 ? t.ratMais.replace('{0}', r.dif) : r.dif < 0 ? t.ratMenos.replace('{0}', -r.dif) : t.ratZero));
  }
  const nomeLimpo = s => s.replace(/-bot$/i, '').normalize('NFD').replace(/[^\w ]/g, '').trim().toLowerCase();
  // Index of the name that best matches what was typed, or -1.
  function acharNome(texto, nomes) {
    const x = nomeLimpo(texto), ns = nomes.map(nomeLimpo);
    if (!x) return -1;
    for (const f of [k => k === x, k => k.startsWith(x), k => k.includes(x)]) { const i = ns.findIndex(f); if (i >= 0) return i; }
    return -1;
  }

  const api = { lerRating, falarRating, ehRitmo, ritmo, tempo, acharNome, COLUNAS, tx, padrao, validar, lerFen, casa, coluna, descrever, rotuloCasa, falarSan, falarLance, uci, acharLance, pecasDaCor, lado, listarPecas, listarLinha, raio };
  if (typeof module !== 'undefined') module.exports = api; else raiz.XA = api;
})(typeof window !== 'undefined' ? window : globalThis);
