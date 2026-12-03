// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Lucas Nunes Costa
const t = require('node:test'), a = require('node:assert'), X = require('../extensao/core.js'), I = require('../extensao/i18n.js');
const C = (o = {}) => ({ ...X.padrao('pt'), ...o });
const L = (from, to, piece, san, o = {}) => ({ from, to, piece, san, ...o });
const ok = (s, ls, san, letras = 'en') => a.equal(X.acharLance(s, ls, C({ letras })).lance?.san, san, s);
const ruim = (s, ls, letras = 'en') => a.ok(X.acharLance(s, ls, C({ letras })).erro, s);
const INI = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
t('moves', () => {
  const ls = [L('e2', 'e4', 'p', 'e4'), L('g1', 'f3', 'n', 'Nf3'), L('e4', 'd5', 'p', 'exd5'), L('e1', 'g1', 'k', 'O-O+')];
  ok('e4', ls, 'e4'); ok('e2e4', ls, 'e4'); ok('nf3', ls, 'Nf3'); ok('Ngf3', ls, 'Nf3'); ok('g1f3', ls, 'Nf3');
  ok('exd5', ls, 'exd5'); ok('ed5', ls, 'exd5'); ruim('d5', ls); ok('e1g1', ls, 'O-O+');
  ruim('xyz', ls); ruim('e5', ls); ruim('e4=Q', ls); ruim('prev', ls);
});
t('Portuguese and Spanish letters', () => {
  const ls = [L('g1', 'f3', 'n', 'Nf3'), L('e1', 'e2', 'k', 'Ke2'), L('h1', 'h3', 'r', 'Rh3'), L('f1', 'b5', 'b', 'Bb5')];
  for (const l of ['pt', 'es']) { ok('Cf3', ls, 'Nf3', l); ok('cf3', ls, 'Nf3', l); ok('Re2', ls, 'Ke2', l); ok('Th3', ls, 'Rh3', l); }
  ok('Bb5', ls, 'Bb5', 'pt'); ok('Ab5', ls, 'Bb5', 'es'); ok('ab5', ls, 'Bb5', 'es'); ruim('Nf3', ls, 'es');
  const p = [L('a4', 'b5', 'p', 'axb5'), L('f1', 'b5', 'b', 'Bb5')];
  ok('ab5', p, 'axb5', 'es'); ok('Ab5', p, 'Bb5', 'es');
});
t('lowercase: pawn first, otherwise the piece', () => {
  const ls = [L('b2', 'c3', 'p', 'bxc3'), L('d2', 'c3', 'b', 'Bxc3')];
  ok('bxc3', ls, 'bxc3'); ok('bc3', ls, 'bxc3'); ok('Bxc3', ls, 'Bxc3'); ok('bc3', [ls[1]], 'Bxc3');
  const b5 = [L('f1', 'b5', 'b', 'Bb5'), L('b4', 'b5', 'p', 'b5')];
  ok('bb5', b5, 'Bb5'); ok('b5', b5, 'b5'); ok('b4b5', b5, 'b5'); ruim('bb5', [b5[1]]);
  ruim('b1c3', [L('d2', 'c3', 'b', 'Bc3')]);
});
t('castling with and without hyphens', () => {
  const ls = [L('e1', 'g1', 'k', 'O-O'), L('e1', 'c1', 'k', 'O-O-O')];
  for (const s of ['00', 'oo', 'OO', '0-0', 'O-O', 'o-o']) for (const l of ['en', 'pt', 'es']) ok(s, ls, 'O-O', l);
  for (const s of ['000', 'ooo', '0-0-0', 'O-O-O']) ok(s, ls, 'O-O-O');
  ruim('00', [ls[1]]); ruim('0', ls); ruim('0000', ls);
});
t('ambiguous', () => {
  const ls = [L('b1', 'd2', 'n', 'Nbd2'), L('f3', 'd2', 'n', 'Nfd2')];
  ruim('Nd2', ls); ok('Nbd2', ls, 'Nbd2'); ok('f3d2', ls, 'Nfd2');
});
t('promotion', () => {
  const ls = [...'qrbn'].map(p => L('a7', 'a8', 'p', 'a8=' + p.toUpperCase(), { promotion: p }));
  ok('a8', ls, 'a8=Q'); ok('a8=R', ls, 'a8=R'); ok('a7a8n', ls, 'a8=N'); ok('a8=C', ls, 'a8=N', 'pt'); ok('a8=A', ls, 'a8=B', 'es');
});
t('speech in three languages and styles', () => {
  const f = (s, o) => X.falarSan(s, C(o));
  a.equal(f('e4'), 'peão e4'); a.equal(f('Nxf3+'), 'cavalo captura f3, xeque');
  a.equal(f('exd8=Q#'), 'peão e captura d8, promove a dama, xeque-mate');
  a.equal(f('Nf3', { lingua: 'es' }), 'caballo f3'); a.equal(f('Bxc6', { lingua: 'en' }), 'bishop takes c6');
  a.equal(f('a4', { casas: 'ana' }), 'peão ana 4'); a.equal(f('a4', { casas: 'ana', lingua: 'es' }), 'peón ana 4');
  a.equal(f('Nbd2', { casas: 'nato', lingua: 'en' }), 'knight bravo delta 2');
  a.equal(X.falarLance({ san: 'Nf3' }, C({ lances: 'san' })), 'Nf3');
});
t('coordinates from positions', () => {
  const d = (x, y) => X.uci(x, y);
  a.equal(d(INI, 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'), 'e2e4');
  a.equal(d('4k3/8/8/8/8/8/8/4K2R w K - 0 1', '4k3/8/8/8/8/8/8/5RK1 b - - 1 1'), 'e1g1');
  a.equal(d('8/P7/8/8/8/8/8/K1k5 w - - 0 1', 'N7/8/8/8/8/8/8/K1k5 b - - 0 1'), 'a7a8n');
  a.equal(d('k7/8/8/3pP3/8/8/8/K7 w - d6 0 1', 'k7/8/3P4/8/8/8/8/K7 b - - 0 1'), 'e5d6');
  a.equal(d('k7/8/8/3p4/4P3/8/8/K7 w - - 0 1', 'k7/8/8/3P4/8/8/8/K7 b - - 0 1'), 'e4d5');
});
t('pieces, lines and rays', () => {
  a.equal(X.listarPecas(INI, 'N', C()), 'Brancas. cavalos: b1, g1');
  a.equal(X.listarPecas(INI, 'd', C({ letras: 'pt' })), 'Pretas. dama: d8');
  a.equal(X.listarPecas(INI, 'A', C({ letras: 'es' })), 'Brancas. bispos: c1, f1');
  a.match(X.listarPecas(INI, 'a', C()), /^Pretas\. rei: e8\. dama: d8/);
  a.match(X.listarPecas(INI, 'x', C({ letras: 'es' })), /^Pretas\. rei: e8/);
  a.match(X.listarPecas(INI, undefined, C()), /^Brancas\. rei: e1.*Pretas\. rei: e8/);
  a.match(X.listarPecas(INI, 'z', C()), /desconhecida/);
  a.match(X.listarLinha(INI, 'e', C()), /^e1 rei branco, e2 peão branco, e7/); a.equal(X.listarLinha(INI, '4', C()), '4: vazia');
  a.equal(X.raio(INI, 'e2', true, 2, false, C()), 'abaixo: e1 rei branco');
});
t('square label', () => {
  const p = { t: 'n', c: 'w' }, r = o => X.rotuloCasa('b1', p, C(o));
  a.equal(r(), 'b1 cavalo branco'); a.equal(r({ posicao: 'depois', casas: 'ana' }), 'cavalo branco bella 1');
  a.equal(r({ peca: 'maiuscula', cor: 'nada' }), 'b1 N'); a.equal(r({ peca: 'letra', cor: 'letra', posicao: 'nada' }), 'w n');
  a.equal(r({ lingua: 'en' }), 'b1 white knight'); a.equal(X.rotuloCasa('e4', null, C({ posicao: 'nada' })), 'e4');
});
t('invalid settings fall back to defaults', () => {
  a.deepEqual(X.validar({ casas: 'xxx', zzz: 1, lances: 'san' }, 'es'), { ...X.padrao('es'), lances: 'san' });
  a.deepEqual(X.validar(null, 'fr'), X.padrao('en'));
});
t('three languages share keys and options', () => {
  const chaves = (o, p = '') => Object.entries(o).flatMap(([k, v]) => Array.isArray(v) ? [`${p}${k}[${v.length}]`] : typeof v === 'object' ? chaves(v, p + k + '/') : [p + k]).sort();
  a.deepEqual(chaves(I.T.es), chaves(I.T.pt)); a.deepEqual(chaves(I.T.en), chaves(I.T.pt));
  for (const k in I.OPCOES) for (const v of I.OPCOES[k]) a.ok(I.T.pt.cfg[`${k}.${v}`], `${k}.${v}`);
  const c = require('node:fs').readFileSync(__dirname + '/../extensao/content.js', 'utf8');
  for (const [, k] of c.matchAll(/\bt\(\)\.(\w+)/g)) a.ok(k in I.T.pt, k);
});
t('same version in manifest and code', () => {
  const c = require('node:fs').readFileSync(__dirname + '/../extensao/content.js', 'utf8');
  a.equal(c.match(/VERSAO = '([^']+)'/)[1], require('../extensao/manifest.json').version);
});
t('file names follow FIDE rule D.2.1', () => {
  const semAcento = s => s.normalize('NFD').replace(/[^a-z]/g, '');
  const fide = ['anna', 'bella', 'cesar', 'david', 'eva', 'felix', 'gustav', 'hector'];
  for (const l in I.T) a.deepEqual(I.T[l].ana.map(semAcento).map(x => x === 'ana' ? 'anna' : x), fide, l);
});
t('help: one command per line', () => {
  for (const l in I.T) for (const x of I.T[l].ajuda) a.equal(x.split(': ').length, 2, x);
});
t('game setup: times and bot names', () => {
  a.equal(X.tempo('10 min'), '10'); a.equal(X.tempo('10'), '10'); a.equal(X.tempo('15 + 10'), '15+10'); a.equal(X.tempo('15+10'), '15+10'); a.equal(X.tempo('15|10'), '15+10');
  a.equal(X.tempo('No Timer'), '0'); a.equal(X.tempo('Sem Tempo'), '0'); a.equal(X.tempo('0'), '0');
  const n = ['Zach-BOT', 'June-BOT', 'Antônio-BOT', 'Li Wei-BOT'];
  a.equal(X.acharNome('june', n), 1); a.equal(X.acharNome('anto', n), 2); a.equal(X.acharNome('antonio', n), 2); a.equal(X.acharNome('wei', n), 3); a.equal(X.acharNome('xyz', n), -1);
});
t('online time controls keep minutes, seconds and days apart', () => {
  const r = { '5 + 3': '5+3', '5+3': '5+3', '10 min': '10', '10': '10', '1 min': '1', '1 dia': '1d', '3 dias': '3d', '3d': '3d', '3 days': '3d', '30 segs': '30s', '30s': '30s', '30 sec': '30s', '20 segs + 1': '20s+1', '20s+1': '20s+1', '10 min (Rápido)': '10', '5 + 3 (Blitz)': '5+3', '5|3': '5+3', abc: '', '': '' };
  for (const k in r) a.equal(X.ritmo(k), r[k], k);
  // Custom clocks: what is typed and what the site shows end up the same.
  const rel = { '45+30': [2700, 30], '45 + 30 (Rápido)': [2700, 30], '50': [3000, 0], '50 min (Rápido)': [3000, 0], '30s': [30, 0], '30 segs (Bullet)': [30, 0], '1:30+1': [90, 1], '1:30 + 1 (Bullet)': [90, 1], '90s+1': [90, 1] };
  for (const k in rel) a.deepEqual(X.relogio(k), { seg: rel[k][0], inc: rel[k][1] }, k);
  for (const k of ['1 dia', '3 dias', '0', 'abc', '']) a.equal(X.relogio(k), null, k);
});
t('only real time controls are taken as such', () => {
  for (const s of ['30 s', '3 d', '1 min', '5 + 3', '30 segs', '20 segs + 1', '1 dia', '3 dias', '3 days', '3 días', '30 sec', '10 + 5']) a.ok(X.ehRitmo(s), s);
  for (const s of ['422.259 JOGANDO', '38.102.205 PARTIDAS HOJE', '422.259', '2', '10 min (Rápido)', 'Padrão', '']) a.ok(!X.ehRitmo(s), s);
});
t('rating and its change', () => {
  const f = (n, d, l = 'pt') => X.falarRating(X.lerRating(n, d), C({ lingua: l }));
  a.equal(f('709', '+23'), '686 mais 23, agora 709'); a.equal(f('513', '-27'), '540 menos 27, agora 513'); a.equal(f('513', '\u221227'), '540 menos 27, agora 513');
  a.equal(f('(628)', ''), '628'); a.equal(f('628', '+0'), '628, sem mudança'); a.equal(f('', ''), '');
  a.equal(f('709', '+23', 'en'), '686 plus 23, now 709'); a.equal(f('513', '-27', 'es'), '540 menos 27, ahora 513');
});
t('premoves', () => {
  const p = (s, fen, cor = 'w', l = 'en') => X.acharPremove(s, fen, cor, C({ letras: l }));
  const ir = (s, r, fen, cor, l) => { const m = p(s, fen, cor, l).lance; a.equal(m && m.from + m.to + (m.promotion || ''), r, s); };
  ir('e4', 'e2e4', INI); ir('nf3', 'g1f3', INI); ir('Cf3', 'g1f3', INI, 'w', 'pt'); ir('e2e4', 'e2e4', INI); ir('e5', 'e7e5', INI, 'b'); ir('nf6', 'g8f6', INI, 'b');
  ir('exd3', 'e2d3', INI); ir('bb5', 'f1b5', INI); ir('00', 'e1g1', INI); ir('000', 'e8c8', INI, 'b');
  // Two knights reach d2: it must ask, never guess.
  const dois = '4k3/8/8/8/8/5N2/8/1N2K3 b - - 0 1';
  a.ok(p('nd2', dois).erro); ir('nbd2', 'b1d2', dois); ir('f3d2', 'f3d2', dois);
  // A piece that can go there now wins over a blocked one.
  const torres = '4k3/8/8/8/8/8/8/R2QK2R b - - 0 1';
  ir('rf1', 'h1f1', torres);
  // Recapture on a square held by an own piece.
  ir('Qxd4', 'd1d4', '4k3/8/8/8/3P4/8/8/3QK3 b - - 0 1');
  ir('a8', 'a7a8q', '4k3/P7/8/8/8/8/8/4K3 b - - 0 1'); ir('a8=N', 'a7a8n', '4k3/P7/8/8/8/8/8/4K3 b - - 0 1');
  a.ok(p('e5', INI).erro); a.ok(p('Ke4', INI).erro); a.ok(p('xyz', INI).erro);
});
t('help by area', () => {
  for (const l in I.T) {
    const c = C({ lingua: l });
    for (const a1 of Object.keys(X.AREAS)) { a.ok(I.T[l].areas[a1], a1); for (const x of X.ajuda(a1, c)) a.ok(x, a1); a.equal(new Set(X.ajuda(a1, c)).size, X.ajuda(a1, c).length, a1); }
    a.equal(X.ajuda('tudo', c).length, I.T[l].ajuda.length);
    // Same commands in the same order in every language (only the theme example differs).
    a.deepEqual(I.T[l].ajuda.map(x => x.split(': ')[0].replace(/^theme .*/, 'theme x')), I.T.pt.ajuda.map(x => x.split(': ')[0].replace(/^theme .*/, 'theme x')));
  }
  // Engine commands never show up in a game's help, and game commands never in the lobby.
  for (const k of ['bot', 'online', 'problema']) for (const x of X.ajuda(k, C())) a.ok(!/^(eval|best|lines|line|engine):/.test(x), x);
  for (const x of X.ajuda('saguao', C())) a.ok(!/^(resign|draw|takeback|e4):/.test(x), x);
  const todas = new Set(Object.keys(X.AREAS).flatMap(k => X.ajuda(k, C())));
  a.deepEqual(I.T.pt.ajuda.filter(x => !todas.has(x)), []);
});
t('evaluation in words', () => {
  const f = (s, l = 'pt') => X.falarNota(s, C({ lingua: l }));
  a.equal(f('+0.37'), 'Brancas mais 0.37'); a.equal(f('-1.50'), 'Pretas mais 1.50'); a.equal(f('\u22121.50'), 'Pretas mais 1.50'); a.equal(f('0.00'), 'igual'); a.equal(f('+0.00'), 'igual');
  a.equal(f('M3'), 'mate em 3 para as brancas'); a.equal(f('-M2'), 'mate em 2 para as pretas'); a.equal(f('+M1', 'en'), 'mate in 1 for white'); a.equal(f('-0.2', 'es'), 'Negras más 0.2');
});
t('classification from the icon color', () => {
  const r = { '#FA412D': 'capivarada', 'rgb(250, 65, 45)': 'capivarada', 'rgba(255, 164, 89, 1)': 'erro', '#749BBF': 'otimo', 'rgb(213, 164, 125)': 'livro', '#008CD1': 'habilidade', 'rgb(0, 0, 0)': '', 'var(--x)': '', '': '' };
  for (const k in r) a.equal(X.classeDaCor(k), r[k], k);
  for (const l in I.T) for (const k of ['brilhante', 'otimo', 'livro', 'melhor', 'bom', 'imprecisao', 'erro', 'chance', 'capivarada', 'habilidade']) a.ok(I.T[l].classes[k], l + k);
});
t('back from the analysis goes to the game, and never during one', () => {
  a.equal(X.paginaDaPartida('/analysis/game/live/123/review'), '/game/live/123'); a.equal(X.paginaDaPartida('/analysis/game/live/123/analysis'), '/game/live/123');
  a.equal(X.paginaDaPartida('/pt/analysis/game/daily/9'), '/pt/game/daily/9'); a.equal(X.paginaDaPartida('/analysis/game/computer/abc-1/review'), null); a.equal(X.paginaDaPartida('/play/online'), null);
  for (const k of Object.keys(X.AREAS)) a.equal(X.ajuda(k, C()).some(x => x.startsWith('back: ')), !['bot', 'online', 'busca', 'corrida'].includes(k), k);
});
t('menu pages', () => {
  for (const c of ['/', '/home', '/pt-BR/home', '/pt', '/play', '/puzzles', '/settings', '/settings/themes', '/member/x', '/stats/x', '/friends', '/messages/News', '/games/archive', '/daily', '/live', '/events', '/events/info/x/games', '/pt/events/x', '/watch', '/play/friend', '/play/coach', '/lessons/x', '/news', '/puzzles/problem/1']) a.ok(X.ehMenu(c), c);
  // Pages with a board of their own and sign-in pages are never the menu.
  for (const c of ['/play/online', '/play/online/new', '/play/computer', '/play/computer/Zach-BOT', '/play/arena/1', '/game/live/1', '/pt/game/1', '/puzzles/learning', '/puzzles/rated', '/puzzles/rush', '/puzzles/battle', '/analysis', '/analysis/game/live/1/review', '/live/game/1', '/events/2026-x-masters/06/Adams_M-Mc_Shane', '/pt/events/x/1/a-b', '/register', '/login', '/login_and_go']) a.ok(!X.ehMenu(c), c);
  for (const c of ['/', '/home', '/play', '/es/home']) a.ok(X.ehEntrada(c), c);
  for (const c of ['/settings', '/member/x', '/puzzles']) a.ok(!X.ehEntrada(c), c);
  for (const c of ['/play/friend', '/play/abc', '/live', '/challenge/x', '/pt/play/x']) a.ok(X.podeTerJogo(c), c);
  for (const c of ['/play/coach', '/play/computer', '/lessons/x', '/member/x', '/puzzles', '/analysis', '/']) a.ok(!X.podeTerJogo(c), c);
});
t('clean PGN', () => {
  const p = X.pgnLimpo({ Event: 'Live Chess', White: 'A "x"', Black: 'B', Result: '0-1', ECO: 'A00' }, ['g3', 'g6', 'Bg2']);
  a.equal(p, '[Event "Live Chess"]\n[White "A \\"x\\""]\n[Black "B"]\n[Result "0-1"]\n[ECO "A00"]\n\n1. g3 g6 2. Bg2 0-1\n');
  const longo = X.pgnLimpo({ Result: '*' }, Array(90).fill('Nf3')); for (const l of longo.split('\n')) a.ok(l.length <= 80, l);
  a.match(X.pgnLimpo({ FEN: '4k3/8/8/8/8/8/8/4K3 b - - 0 5' }, ['Kd7', 'Kd2', 'Kd6']), /5\.\.\. Kd7 6\. Kd2 Kd6 \*/);
  a.match(X.pgnLimpo({}, []), /\*\n$/);
});
t('no hints, engine or copying in the help of games and rush', () => {
  for (const k of ['bot', 'online', 'corrida']) for (const x of X.ajuda(k, C())) a.ok(!/^(hint|v|eval|best|lines|line 2|engine|fen|pgn|pgn full|load|free):/.test(x), k + ' ' + x);
  a.ok(X.ehMenu('/tournaments')); a.ok(X.ehMenu('/tournament/abc')); a.ok(!X.ehMenu('/play/arena/1'));
});
t('address of the review and analysis of a game', () => {
  const p = X.paginaDaAnalise;
  a.equal(p('/game/live/123', 'review'), '/analysis/game/live/123/review'); a.equal(p('/game/123', 'analysis'), '/analysis/game/live/123/analysis');
  a.equal(p('/pt-BR/game/daily/9', 'review'), '/pt-BR/analysis/game/daily/9/review'); a.equal(p('/play/online', 'review'), null); a.equal(p('/play/arena/11', 'review'), null);
});
t('the coach is not in the help of games', () => {
  for (const k of ['bot', 'online', 'problema', 'corrida']) a.ok(!X.ajuda(k, C()).some(x => x.startsWith('coach: ')), k);
});
t('challenge link and end reason', () => {
  a.equal(X.linkDesafio('https://link.chess.com/play/Ab12cd'), 'https://link.chess.com/play/Ab12cd'); a.equal(X.linkDesafio(' https://link.chess.com/play/Ab12cd\n'), 'https://link.chess.com/play/Ab12cd');
  for (const s of ['Link do Desafio', 'https://evil.com/play/x', 'https://link.chess.com.evil.com/play/x', 'https://link.chess.com/play/', 'javascript:alert(1)', '']) a.equal(X.linkDesafio(s), '', s);
  a.ok(X.motivoValido('Fulano venceu por xeque-mate')); a.ok(X.motivoValido('Fulano won by resignation'));
  for (const s of ['não terminada', 'unterminated', 'no terminada', '']) a.ok(!X.motivoValido(s), s);
});
t('broadcast games', () => {
  a.deepEqual(X.partidaEvento('/events/2026-london-masters/06/Maroroa_Jones_Gawain-Samunenkov_Ihor'), { rodada: '6', nomes: 'Maroroa Jones Gawain - Samunenkov Ihor' });
  a.equal(X.partidaEvento('/pt/events/x/10/a_b-c').rodada, '10');
  for (const c of ['/events', '/events/info/x/games', '/events/x', '/events/info/x', '/game/live/1']) a.equal(X.partidaEvento(c), null, c);
  a.equal(X.paginaDaAnalise('/live/game/123', 'review'), '/analysis/game/live/123/review');
  for (const k of ['assistir', 'assistida']) for (const x of X.ajuda(k, C())) a.ok(!/^(rematch|rematch swap|new|rating|coach|takeback|resign):/.test(x), k + x);
  for (const x of X.ajuda('assistir', C())) a.ok(!/^(resign|draw|takeback|premove|play|time|link):/.test(x), x);
});
