// Lógica pura: sem acesso à página e sem engine.
(function (raiz) {
  const NOMES = { p: ['peão', 'peões'], n: ['cavalo', 'cavalos'], b: ['bispo', 'bispos'], r: ['torre', 'torres'], q: ['dama', 'damas'], k: ['rei', 'reis'] };
  const PT = { C: 'N', B: 'B', T: 'R', D: 'Q', R: 'K' };
  const COLUNAS = 'abcdefgh';
  const corNome = (t, c) => (c === 'w' ? 'branc' : 'pret') + ('rq'.includes(t) ? 'a' : 'o');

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

  const descrever = p => p ? `${NOMES[p.t][0]} ${corNome(p.t, p.c)}` : 'vazia';

  function falarSan(san) {
    const fim = san.includes('#') ? ', xeque-mate' : san.includes('+') ? ', xeque' : '';
    const s = san.replace(/[+#!?]/g, '');
    if (s === 'O-O') return 'roque pequeno' + fim;
    if (s === 'O-O-O') return 'roque grande' + fim;
    const m = s.match(/^([KQRBN]?)([a-h]?)([1-8]?)(x?)([a-h][1-8])(?:=?([QRBN]))?$/);
    if (!m) return san;
    const origem = (m[2] + ' ' + m[3]).trim();
    let t = NOMES[(m[1] || 'p').toLowerCase()][0];
    if (origem) t += ' ' + origem;
    t += (m[4] ? ' captura ' : ' ') + m[5][0] + ' ' + m[5][1];
    if (m[6]) t += ', promove a ' + NOMES[m[6].toLowerCase()][0];
    return t + fim;
  }

  // Devolve { lance } ou { erro }. Só aceita um lance que seja único entre os legais.
  function acharLance(texto, legais, idioma) {
    const s = texto.trim().replace(/[+#!?\s]/g, '');
    const roque = s.toUpperCase().replace(/0/g, 'O');
    if (roque === 'O-O' || roque === 'O-O-O') {
      const l = legais.find(x => x.san.replace(/[+#]/g, '') === roque);
      return l ? { lance: l } : { erro: 'Roque não é legal agora' };
    }
    // Minúsculas só onde não se confundem com colunas.
    const aceitas = idioma === 'pt' ? 'CBTDRtr' : 'KQRBNkqrn';
    const promos = idioma === 'pt' ? 'TCBDtcbd' : 'QRBNqrbn';
    const m = s.match(new RegExp(`^([${aceitas}]?)([a-h]?)([1-8]?)[x:]?([a-h][1-8])(?:=?([${promos}]))?$`));
    if (!m) return { erro: `Comando ou lance inválido: ${texto}` };
    const letra = ch => { const u = ch.toUpperCase(); return (idioma === 'pt' ? PT[u] : u).toLowerCase(); };
    const coord = !m[1] && m[2] && m[3];
    const promo = m[5] ? letra(m[5]) : null;
    let c = legais.filter(l => l.to === m[4] &&
      (!m[2] || l.from[0] === m[2]) && (!m[3] || l.from[1] === m[3]) &&
      (coord || l.piece === (m[1] ? letra(m[1]) : 'p')) &&
      (m[1] || m[2] || l.piece !== 'p' || l.from[0] === l.to[0]));
    const promove = c.some(l => l.promotion);
    if (promo && !promove) return { erro: `Lance ilegal: ${texto}` };
    if (promove) c = c.filter(l => l.promotion === (promo || 'q'));
    if (!c.length) return { erro: `Lance ilegal: ${texto}` };
    if (c.length > 1) return { erro: 'Lance ambíguo. Informe a origem: ' + c.map(l => l.from + l.to).join(' ou ') };
    return { lance: c[0] };
  }

  function listarPecas(fen, letra, idioma) {
    const casas = lerFen(fen), c = letra === letra.toUpperCase() ? 'w' : 'b';
    const u = letra.toUpperCase(), ordem = 'kqrbnp';
    const tipos = u === 'A' ? ordem : u === 'P' ? 'p' : ((idioma === 'pt' ? PT[u] : u) || '').toLowerCase();
    if (!tipos || !ordem.includes(tipos)) return 'Peça desconhecida: ' + letra;
    const r = [];
    for (const t of tipos) {
      const onde = Object.keys(casas).filter(q => casas[q].t === t && casas[q].c === c).sort();
      if (onde.length) r.push(`${NOMES[t][onde.length > 1 ? 1 : 0]}: ${onde.join(', ')}`);
    }
    return (c === 'w' ? 'Brancas. ' : 'Pretas. ') + (r.join('. ') || 'nenhuma');
  }

  function listarLinha(fen, alvo) {
    const casas = lerFen(fen);
    const qs = /\d/.test(alvo) ? [...COLUNAS].map(f => f + alvo) : [1, 2, 3, 4, 5, 6, 7, 8].map(n => alvo + n);
    return qs.filter(q => casas[q]).map(q => `${q} ${descrever(casas[q])}`).join(', ') || `${alvo}: vazia`;
  }

  const DIAG = [[1, 1, 'diagonal acima à direita'], [1, -1, 'diagonal abaixo à direita'], [-1, -1, 'diagonal abaixo à esquerda'], [-1, 1, 'diagonal acima à esquerda']];
  const RETO = [[0, 1, 'acima'], [1, 0, 'à direita'], [0, -1, 'abaixo'], [-1, 0, 'à esquerda']];
  function raio(fen, casa, reto, i, invertido) {
    const casas = lerFen(fen), [dx, dy, nome] = (reto ? RETO : DIAG)[i], s = invertido ? -1 : 1;
    let f = COLUNAS.indexOf(casa[0]) + dx * s, n = +casa[1] + dy * s;
    const r = [];
    while (f >= 0 && f < 8 && n > 0 && n < 9) {
      const q = COLUNAS[f] + n;
      r.push(casas[q] ? `${q} ${descrever(casas[q])}` : q);
      f += dx * s; n += dy * s;
    }
    return `${nome}: ${r.join(', ') || 'borda'}`;
  }

  const api = { NOMES, COLUNAS, lerFen, descrever, falarSan, acharLance, listarPecas, listarLinha, raio };
  if (typeof module !== 'undefined') module.exports = api; else raiz.XA = api;
})(typeof window !== 'undefined' ? window : globalThis);
