const t = require('node:test'), a = require('node:assert'), X = require('../extensao/core.js');
const L = (from, to, piece, san, o = {}) => ({ from, to, piece, san, ...o });
const ok = (s, ls, san, id) => a.equal(X.acharLance(s, ls, id).lance?.san, san, s);
const ruim = (s, ls, id) => a.ok(X.acharLance(s, ls, id).erro, s);
t('lances', () => {
  const ls = [L('e2', 'e4', 'p', 'e4'), L('g1', 'f3', 'n', 'Nf3'), L('e4', 'd5', 'p', 'exd5'), L('e1', 'g1', 'k', 'O-O+')];
  ok('e4', ls, 'e4'); ok('e2e4', ls, 'e4'); ok('nf3', ls, 'Nf3'); ok('Ngf3', ls, 'Nf3'); ok('g1f3', ls, 'Nf3');
  ok('exd5', ls, 'exd5'); ok('ed5', ls, 'exd5'); ruim('d5', ls); ok('0-0', ls, 'O-O+'); ok('e1g1', ls, 'O-O+');
  ruim('xyz', ls); ruim('e5', ls); ruim('e4=Q', ls);
});
t('português', () => {
  const ls = [L('g1', 'f3', 'n', 'Nf3'), L('e1', 'e2', 'k', 'Ke2'), L('h1', 'h3', 'r', 'Rh3')];
  ok('Cf3', ls, 'Nf3', 'pt'); ok('Re2', ls, 'Ke2', 'pt'); ok('Th3', ls, 'Rh3', 'pt'); ruim('cf3', ls, 'pt');
});
t('b minúsculo é sempre peão', () => {
  const ls = [L('b2', 'c3', 'p', 'bxc3'), L('d2', 'c3', 'b', 'Bxc3')];
  ok('bxc3', ls, 'bxc3'); ok('Bxc3', ls, 'Bxc3'); ruim('bc3', [ls[1]]);
});
t('ambíguo', () => {
  const ls = [L('b1', 'd2', 'n', 'Nbd2'), L('f3', 'd2', 'n', 'Nfd2')];
  ruim('Nd2', ls); ok('Nbd2', ls, 'Nbd2'); ok('f3d2', ls, 'Nfd2');
});
t('promoção', () => {
  const ls = [...'qrbn'].map(p => L('a7', 'a8', 'p', 'a8=' + p.toUpperCase(), { promotion: p }));
  ok('a8', ls, 'a8=Q'); ok('a8=R', ls, 'a8=R'); ok('a7a8n', ls, 'a8=N'); ok('a8=C', ls, 'a8=N', 'pt');
});
t('fala', () => {
  a.equal(X.falarSan('Nxf3+'), 'cavalo captura f 3, xeque');
  a.equal(X.falarSan('exd8=Q#'), 'peão e captura d 8, promove a dama, xeque-mate');
  a.equal(X.falarSan('R1e2'), 'torre 1 e 2');
});
t('posição', () => {
  const f = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  a.equal(X.listarPecas(f, 'N', 'en'), 'Brancas. cavalos: b1, g1'); a.equal(X.listarPecas(f, 'd', 'pt'), 'Pretas. dama: d8');
  a.match(X.listarLinha(f, 'e'), /^e1 rei branco, e2 peão branco, e7/); a.equal(X.listarLinha(f, '4'), '4: vazia');
  a.equal(X.raio(f, 'e2', true, 2, false), 'abaixo: e1 rei branco');
});
