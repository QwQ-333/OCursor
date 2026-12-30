// 他用的小道具：窗、门、收音机、杯子、书、捡回来的东西、萤火虫、蝴蝶。全是拼出来的小图，一个字一格，颜色在 INK2 里。
//   名字用下划线开头的画在他身后，别的画在他身前；同一样东西要是一会儿在后一会儿在前（门板），就两边各存一份。
//   画法是跟别人学的：先铺大块、压斜边，两块木头交接的地方对比再加重，纹理最后上（saint11《Wood》）；墙低饱和，摆在前头的小东西高饱和（saint11《Modern / Indoors》）；
//   翅膀往下扇快、往上收慢，身子和翅膀反着动，快的翅膀只要两三张（saint11《Wings》）；布跟着风一节一节地晚一步（saint11《Fabric》）。
import { TOYS, BED } from './toys.js'; import { FEST } from './fest.js';
const { min, max, abs, sin, round, floor, PI } = Math;
export const INK2 = {
  d: '#46303a', m: '#7a4d45', n: '#a9714f', l: '#d9a873', w: '#f1e4d3', x: '#c9b3c4', s: '#8d93b8', t: '#2f6470', T: '#58a09c', v: '#3f6b57', V: '#74a263', u: '#b3cc7c', p: '#f0a7b5', P: '#fbd3d6', R: '#9c3b4c',
  1: '#1c2350', 2: '#2b3672', 3: '#4b4f94', 4: '#6ba4da', 5: '#93c5ea', 6: '#cbe6f2', 7: '#5a4a86', 8: '#c4718a', 9: '#f2a56f', A: '#8f86c4', B: '#eab0b4', C: '#fbdcae', E: '#0f1433', F: '#354a7a', G: '#7fa7a0', H: '#6d4a72',
};
/** 一块拼图的板子 */
const board = (w, h, fill = '.') => {
  const a = Array.from({ length: h }, () => Array(w).fill(fill));
  const o = { w, h, px(x, y, c) { x = round(x); y = round(y); if (x >= 0 && y >= 0 && x < w && y < h) a[y][x] = c; return o; }, box(x, y, n, m, c) { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) o.px(x + i, y + j, c); return o; },
    ring(x, y, n, m, c) { return o.box(x, y, n, 1, c).box(x, y + m - 1, n, 1, c).box(x, y, 1, m, c).box(x + n - 1, y, 1, m, c); }, put(rows, x, y) { rows.forEach((r, j) => [...r].forEach((c, i) => c !== '.' && o.px(x + i, y + j, c))); return o; }, rows: () => a.map((r) => r.join('')) };
  return o;
};
const flip = (rows) => rows.map((r) => [...r].reverse().join(''));

// ---------- 窗。里头三十格宽、三十四格高，下面一截矮墙，正好站在地上 ----------
export const WIN = { w: 40, h: 58, x: 5, y: 5, iw: 30, ih: 33, sill: 38 };
/** 外头的天：从上到下三层颜色，交界的地方错着点几格；底下一排屋顶，夜里亮几盏窗 */
function sky([a, b, c], roof, lit, lamp) {
  const { iw: W, ih: H } = WIN, o = board(W, H), e = [10, 20]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (x + y) % 2; o.px(x, y, y < e[0] - 1 + j ? a : y < e[1] - 1 + j ? b : c); }
  const tall = [5, 5, 5, 7, 8, 9, 8, 7, 4, 4, 4, 4, 6, 6, 6, 6, 6, 3, 3, 3, 5, 6, 7, 6, 5, 8, 8, 8, 8, 4]; tall.forEach((n, x) => o.box(x, H - n, 1, n, roof)); for (const [x, y] of lit) o.px(x, H - y, lamp).px(x, H - y - 1, lamp); return o.rows();
}
const SKY = { night: [['1', '2', '3'], 'E', [[5, 3], [9, 2], [14, 3], [22, 3], [26, 5]], 'y'], day: [['4', '5', '6'], 'G', [], 'W'], dusk: [['7', '8', '9'], 'H', [[5, 3], [14, 3], [26, 5]], 'y'], dawn: [['A', 'B', 'C'], 'H', [[22, 3]], 'y'] };
/** 窗框、窗台、窗台下面那截墙。窗洞是空的，天从后面露出来 */
function frame() {
  const { w: W, h: H, x: X, y: Y, iw, ih, sill: S } = WIN, o = board(W, H);
  o.box(X - 3, Y - 3, iw + 6, ih + 3, 'm').ring(X - 4, Y - 4, iw + 8, ih + 5, 'k').box(X - 3, Y - 3, iw + 6, 1, 'l').box(X - 3, Y - 3, 1, ih + 3, 'n').box(X + iw + 2, Y - 2, 1, ih + 2, 'd').box(X - 1, Y - 1, iw + 2, 1, 'd').box(X - 1, Y - 1, 1, ih + 1, 'd');
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) o.px(X + i, Y + j, '.');
  // 窗台：上面那一面亮，前面那一条暗，两头各伸出来一点
  o.box(0, S, W, 6, 'k').box(1, S, W - 2, 3, 'n').box(1, S, W - 2, 1, 'l').box(1, S + 3, W - 2, 2, 'm').box(W - 7, S + 1, 5, 1, 'm').box(4, S + 2, 8, 1, 'm');
  // 矮墙：两块护墙板，最下面一条踢脚线
  const w0 = 3, w1 = W - 3; o.box(w0, S + 6, w1 - w0, H - S - 6, 'k').box(w0 + 1, S + 6, w1 - w0 - 2, H - S - 7, 'F').box(w0 + 1, S + 6, w1 - w0 - 2, 1, '1'); for (const x of [w0 + 3, w0 + 19]) o.box(x, S + 8, 13, 7, '2').box(x, S + 8, 13, 1, '1').box(x, S + 14, 13, 1, 's'); o.box(w0 + 1, H - 4, w1 - w0 - 2, 3, 'm').box(w0 + 1, H - 4, w1 - w0 - 2, 1, 'n');
  return o.rows();
}
/** 一扇窗扇，w 格宽（开到一半、全开的时候斜着看，就窄了）。玻璃上一道斜着的反光 */
function leaf(w, far = 0) {
  const { ih: H } = WIN, o = board(w, H), glass = w > 8; for (let x = 0; x < w; x++) { const cut = round((far * x) / w); o.box(x, cut, 1, H - 2 * cut, x === 0 || x === w - 1 ? 'k' : 'n').px(x, cut, 'k').px(x, H - 1 - cut, 'k'); if (x > 0 && x < w - 1) o.px(x, cut + 1, 'l'); }
  if (w > 5) for (const [a, b] of [[4, 14], [18, 28]]) for (let y = a; y <= b; y++) for (let x = 2; x < w - 2; x++) { const c = (x + y) % 11; o.px(x, y, glass && (c === 3 || c === 4) ? '6' : 'F'); } else o.box(1, 3, max(1, w - 2), H - 6, 'm');
  return o.rows();
}
/** 窗帘：挂在杆子上，风一来下面先鼓起来，一节一节往下传。q 是这一阵风吹到哪，w 有多大 */
function curtain(q, w) {
  const H = 30, o = board(13, H); for (let y = 0; y < H; y++) { const d = y / H, off = w * d * d * 5 * (0.62 + 0.38 * sin(q * 2 * PI - d * 4.2)), wide = 5 + d * 1.6 + w * d; for (let i = 0; i < wide; i++) { const f = (i + (d > 0.5 ? 0.6 : 0)) % 3; o.px(off + i, y, i === 0 || i >= wide - 1 ? 'x' : f < 1 ? 'x' : 'w'); } if (y === H - 1) for (let i = 0; i < wide; i++) o.px(off + i, y, 'x'); }
  return o.rows();
}
/** 拿灯画出来的边：从左下角起笔，往上，过顶，往下，最后封口。k 是画到几成 */
function trace(W, H, k) {
  const o = board(W, H), path = []; for (let y = H - 1; y > 0; y--) path.push([0, y]); for (let x = 0; x < W - 1; x++) path.push([x, 0]); for (let y = 0; y < H - 1; y++) path.push([W - 1, y]); for (let x = W - 1; x > 0; x--) path.push([x, H - 1]);
  const n = round(path.length * k); path.slice(0, n).forEach(([x, y], i) => { const old = n - i; o.px(x, y, old < 6 ? 'W' : old < 40 ? 'y' : 'o'); if (old < 4) o.px(x + 1, y, 'y').px(x - 1, y, 'y').px(x, y - 1, 'y').px(x, y + 1, 'y'); }); return o.rows();
}

// ---------- 门 ----------
export const DOOR = { w: 34, h: 60, x: 4, y: 4, iw: 26, ih: 54 };
function doorway() {
  const { w: W, h: H, x: X, y: Y, iw, ih } = DOOR, o = board(W, H); o.box(0, 0, W, H, 'k').box(1, 1, W - 2, H - 2, 'm').box(1, 1, W - 2, 1, 'l').box(1, 1, 1, H - 2, 'n').box(W - 2, 2, 1, H - 3, 'd').box(X - 1, Y - 1, iw + 2, ih + 1, 'd');
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) o.px(X + i, Y + j, '.'); o.box(1, H - 3, W - 2, 2, 'n').box(1, H - 3, W - 2, 1, 'l').box(0, H - 1, W, 1, 'k'); return o.rows();
}
/** 门外：天，远处一排屋顶，脚下一条小路 */
function outside([a, b, c], roof, path, edge) {
  const { iw: W, ih: H } = DOOR, o = board(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (x + y) % 2; o.px(x, y, y < 11 + j ? a : y < 24 + j ? b : c); }
  [4, 4, 6, 7, 8, 7, 6, 3, 3, 5, 5, 5, 5, 2, 2, 2, 4, 5, 6, 5, 4, 7, 7, 7, 3, 3].forEach((n, x) => o.box(x, 37 - n, 1, n, roof)); o.box(0, 37, W, H - 37, edge); for (let y = 37; y < H; y++) { const s = 2 + (y - 37) * 0.62; o.box(13 - s, y, round(s * 2), 1, path); } return o.rows();
}
function door(w, far = 0) {
  const { ih: H } = DOOR, o = board(w, H); for (let x = 0; x < w; x++) { const cut = round((far * x) / w); o.box(x, cut, 1, H - cut * 2, x === 0 || x === w - 1 ? 'k' : 'n').px(x, cut, 'k').px(x, H - 1 - cut, 'k'); if (x > 0 && x < w - 1) o.px(x, cut + 1, 'l'); }
  if (w > 20) { for (const x of [7, 13, 19]) o.box(x, 2, 1, H - 4, 'm'); o.box(1, 34, w - 2, 1, 'd').box(1, 35, w - 2, 1, 'l').box(1, H - 7, w - 2, 1, 'd').box(1, H - 6, w - 2, 1, 'l'); const R = ['..kkkkk..', '.kFFF6Fk.', 'kFFF6FFFk', 'kFF6FFFFk', 'kkkkkkkkk', 'kFFFFF6Fk', 'kFFFF6FFk', '.kFF6FFk.', '..kkkkk..']; o.put(R, 9, 11).put(['.kk.', 'kyok', 'kook', '.kk.'], 18, 36); }
  else if (w > 8) { o.box(floor(w / 2), 3, 1, H - 6, 'm').put(['kkkk', 'kF6k', 'k6Fk', 'kkkk', 'kFFk', 'kkkk'], floor(w / 2) - 2, 12).put(['kk', 'yk', 'kk'], w - 4, 36); }
  return o.rows();
}
const PAST = { night: ['3', 'E'], day: ['C', 'V'], dusk: ['B', 'H'], dawn: ['C', 'H'] };

// ---------- 收音机 ----------
function radio(beat) {
  const o = board(19, 17), y = beat ? 5 : 6; o.box(1, y, 17, 17 - y - 1, 'k').box(2, y + 1, 15, 17 - y - 4, 't').box(2, y + 1, 15, 1, 'T').box(2, 13, 15, 1, 'k').box(2, 14, 15, 1, 'd').box(3, 15, 2, 1, 'k').box(14, 15, 2, 1, 'k'); o.box(3, y - 2, 13, 1, 'k').box(3, y - 1, 1, 1, 'k').box(15, y - 1, 1, 1, 'k'); o.box(16, 0, 1, y, 's').px(17, 0, 'W').px(15, y - 1, 's');
  const r = beat ? ['.kkkkk.', 'kxhxhxk', 'khxhxhk', 'kxhWhxk', 'khxhxhk', '.kkkkk.'] : ['.kkkkk.', 'kxhxhxk', 'khxhxhk', 'kxhxhxk', '.kkkkk.']; o.put(r, 3, y + 1); o.box(11, y + 2, 5, 2, 'y').box(beat ? 14 : 13, y + 2, 1, 2, 'r').put(['oko', 'kkk'], 12, y + 5).px(12, y + 5, 'l').px(14, y + 5, 'l'); return o.rows();
}

// ---------- 手里的小东西 ----------
const S = {
  cup: ['kkkkkk.', 'kWwwxkk', 'kwwwxkk', 'kwwxxk.', '.kkkk..'], steam1: ['.W', 'W.', '.W', 'W.'], steam2: ['W.', '.W', 'W.', '.W'],
  bookup: ['..kkkk...kkkk..', '.kWWWWkkkWWWWk.', '.kWssWwkwWssWk.', 'kRWWWWwkwWWWWRk', 'kRWsssWkWsssWRk', 'kRwWWWWkWWWWwRk', '.kRRRwwkwwRRRk.', '..kkkkRRRkkkk..', '......kkk......'],
  bookturn: ['..kkkk.kk.kkk..', '.kWWWWkWWkWWWk.', '.kWssWkWWkkssk.', 'kRWWWWkWsWkWWRk', 'kRWsssWkWWkssRk', 'kRwWWWWkWsWkwRk', '.kRRRwwkWWkRRk.', '..kkkkRRkkkkk..', '......kkk......'],
  fan1: ['..kkkkk..', '.kuVuVuk.', 'kuVuVuVuk', 'kVuVuVuVk', 'kuVuVuVuk', '.kuVuVuk.', '..kknkk..', '....n....', '....k....'], fan2: ['....kkk..', '..kkuVuk.', '.kuVuVuVk', '.kVuVuVuk', 'kuVuVuVk.', 'kVuVuVk..', '.kknkk...', '..nk.....', '.k.......'],
  // 捡回来的：四季各几样，夜里还有一颗星
  petal: ['..kkk..', '.kPpPk.', 'kPpykPk', 'kpyWypk', 'kPkypPk', '.kPpPk.', '..kkk..'], clover: ['.kk.kk.', 'kuVkuVk', 'kVVVVVk', '.kVvVk.', 'kuVkVVk', 'kVk.vkk', '.k..vk.'], shell: ['...k...', '.kkBkk.', 'kPBPBPk', 'kPBPBPk', 'kBPBPBk', '.kPBPk.', '..kkk..'], feather: ['.....kk', '...kkWk', '..kW5Wk', '.kW5W5k', 'kW5W5k.', 'k5W5k..', 'nkkk...'],
  maple: ['...k...', '.k.r.k.', 'krkrkrk', 'krrorrk', '.krork.', '..krk..', '...n...'], acorn: ['...n...', '.kkmkk.', 'kmnmnmk', 'kdmdmdk', 'klnnnmk', '.klnmk.', '..kkk..'], ginkgo: ['.kk.kk.', 'kyykyyk', 'kyoyoyk', 'kyyoyyk', '.kyoyk.', '..kyk..', '...n...'],
  cone: ['...k...', '..kmk..', '.kmnmk.', 'knmdmnk', 'kmnmnmk', '.kdmdk.', '..kkk..'], snowman: ['..kkk..', '.kWWWk.', '.kEWEk.', 'kkWoWkk', 'kWWWWxk', 'kWWWxxk', '.kkkkk.'], berry: ['.n...n.', '.kn.nk.', 'kVkkkVk', '.krkrk.', 'krWrRrk', 'krrkrRk', '.kk.kk.'],
  wish: ['...k...', '..kyk..', 'kkyWykk', 'kyWWWyk', '.kyWyk.', 'kyykyyk', 'kkk.kkk'], pebble: ['.kkkk..', 'khggsk.', 'kggghsk', 'khhsssk', '.kkkkk.'],
  cloud: ['......kkkkk.......', '....kkWWWWkkk.....', '..kkWWWWWWWWWkk...', '.kWWWWWWWWWWWWWkk.', 'kWWWwwWWWWWWwwWWWk', 'kwwwxxwwwwwxxwwwwk', '.kxxxxxxxxxxxxxxk.', '..kkkkkkkkkkkkkk..'], orange: ['..uV..', '.kkVk.', 'koyyok', 'koyook', 'kroook', '.kkkk.'], maple2: ['..k..', '.krk.', '.krk.', 'krork', '.krk.', '..k..', '..n..'],
  // 小望远镜：正对着你、斜着、横着；long 是抽长一截
  scope0: ['..kkk..', '.kyyyk.', 'kylbbok', 'kybWbok', 'kobbbok', '.koook.', '..kkk..'], scope1: ['kk.......', 'kokkk....', '.kyllkk..', '..knnoykk', '...kmobWk', '....kkbbk', '......kk.'],
  scope2: ['........kkkkk.', '.kkkkkkkyllybk', 'koynnlkonnobWk', '.kkkkkkkmddmbk', '........kkkkk.'], scope3: ['...........kkkkk.', '.kkkkkkkkkkyllybk', 'koynnlkynlkonnobWk'.slice(0, 17), '.kkkkkkkkkkmddmbk', '...........kkkkk.'],
  // 飞的
  fly1: ['RR...RR', 'RpPkPpR', '.RpkpR.', '..RkR..'], fly2: ['.RR.RR.', '.RPkPR.', '..pkp..', '..RkR..'], fly3: ['...RR..', '..RpR..', '..pPk..', '..Rpk..'], bug: ['y'], glow: ['..u..', '.uyu.', 'uyWyu', '.uyu.', '..u..'], halo: ['.uuu.', 'uuyuu', 'uyWyu', 'uuyuu', '.uuu.'],
  _bird1: ['k...k', '.k.k.', '..k..'], _bird2: ['.....', 'kk.kk', '..k..'], _plane: ['kkk..........', 'kWWkkk.......', '.kWWWWkkkk...', '.kwWWWWWWWkkk', '..kxxwwwwwWWk', '..kwkxxxwkkk.', '..kkkwxkk....', '....kkk......'], _comet: ['oy......', '..yyy.y.', '....yyWW', '......yW'], _moon: ['..WWW..', '.WWy...', 'WWy....', 'WWy....', 'WWy....', '.WWy...', '..WWW..'], _sun: ['..WWW..', '.WyyyW.', 'WyyyyyW', 'WyyyyyW', 'WyyyyyW', '.WyyyW.', '..WWW..'],
  _spark2: ['.o.', 'oWo', '.o.'], _spark1: ['y'], stick: ['s', 's', 's', 's', 's', 's', 's'], stickl: ['s...', 's...', '.s..', '.s..', '..s.', '..s.', '...s'], stickr: ['...s', '...s', '..s.', '..s.', '.s..', '.s..', 's...'],
  bloom1: ['...y...', '.y...y.', '...o...', 'y.oWo.y', '...o...', '.y...y.', '...y...'], bloom2: ['..y....', '.....y.', 'y..o...', '..oWo..', '...o..y', '.y.....', '....y..'], bloom3: ['.....y.', '.y.o...', '..oWo..', '.oWWWo.', '..oWo..', '...o.y.', '.y.....'],
  _cloud: ['...WWWW.....', '.WWWWWWWW...', 'WWWWWWWWWWWW', '.ww6wwww6ww.'], _star: ['W'], _star2: ['.y.', 'yWy', '.y.'],
  // 风里飘的：花瓣、叶子、雪，和一截一截的风
  blow1: ['pP', '.p'], blow2: ['P.', 'pp'], leaf1: ['oo.', '.or'], leaf2: ['.o', 'or', 'r.'], green1: ['uV.', '.Vv'], green2: ['.u', 'uV', 'V.'], snow1: ['W'], snow2: ['.W.', 'WgW', '.W.'], gust: ['gggggg'], gust2: ['ggg'],
  heart: ['.kk.kk.', 'krrkrrk', 'krWrrrk', '.krrrk.', '..krk..', '...k...'], clap1: ['y...y', '.....', '..y..'], spill: ['b', 'b'], rain1: ['W', '5', 'b', 'b'],
  // 灯里跳出来的那一朵小火苗，带着他做操：平常、压扁、拉长、歪着头
  wick: ['...k...', '..kyk..', '..kyyk.', '.kyWyk.', 'kyWWWyk', 'kyWWWyk', 'koyWyok', '.kkkkk.'], wick2: ['...k...', '..kyk..', '.kyyk..', '.kyWyk.', 'kyWWWyk', 'kyWWWyk', 'koyWyok', '.kkkkk.'], wicks: ['...kkk...', '.kkyyykk.', 'kyyWWWyyk', 'kyWWWWWyk', 'koyyWyyok', '.kkkkkkk.'], wickl: ['...k...', '..kyk..', '..kyk..', '..kyyk.', '.kyWyk.', '.kyWyk.', 'kyWWWyk', 'koyWyok', '.kkkkk.'],
  // 堆的小雪人：先一个球，再摞一个，插两根树枝；化的时候一截一截塌下去
  ball: ['..kkkk..', '.kWWWWk.', 'kWWWWWwk', 'kWWWWwwk', 'kWWwwwxk', '.kwwxxk.', '..kkkk..'], ball2: ['..kkk..', '.kWWWk.', 'kWWWWwk', 'kWWWwxk', '.kwwxk.', '..kkk..'],
  man: ['....kkk....', '...kWWWk...', '..kWWWWwk..', '..kWEWEwk..', 'n.kWWoowk.n', '.n.kwwwk.n.', '..nkrrrkn..', '..kWWrWwk..', '.kWWWrWwwk.', '.kWWEWWwxk.', '.kWWWWwwxk.', '..kwwwxxk..', '...kkkkk...'],
  man1: ['...........', '....kkk....', '...kWWWk...', '..kWEWEwk..', '..kWWoowk..', 'n..kwwwk..n', '.nkkrrrkkn.', '..kWWrWwwk.', '.kWWWrWWwk.', '.kWWEWWwxk.', 'kWWWWWwwxxk', 'kwwwwwxxxbk', '.kkkkkkkkk.'],
  man2: ['...........', '...........', '...........', '...........', '....kkkk...', '..kkWWWwk..', '..kWEWEwk..', '.nkwwoowkn.', 'n.kkrrrkk.n', '.kWWWrWwwk.', 'kWWWEWWwwxk', 'kbwwwwwxxbk', '.kkkkkkkkk.'],
};
/** 捡回来的东西，举起来给你看的那一张：大一倍，看得清是什么（《塞尔达》里捧起宝物、《动物森友会》里举起虫子，都是把东西举过头顶再放大一点）。每格取四个点看落在哪一块上，外面自己描一圈边 */
const blob = (w, h, fn) => { const a = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => { const n = {}; for (const [i, j] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { const c = fn(x + i - w / 2, y + j - h / 2); if (c) n[c] = (n[c] ?? 0) + 1; } const best = Object.entries(n).sort((p, q) => q[1] - p[1])[0], sum = Object.values(n).reduce((p, q) => p + q, 0); return sum >= 2 ? best[0] : '.'; })); return a.map((r, y) => r.map((c, x) => (c !== '.' ? c : [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => (a[y + j]?.[x + i] ?? '.') !== '.') ? 'k' : '.')).join('')); };
const { hypot, atan2, cos } = Math, TAU = 2 * PI, turnTo = (x, y, a) => [x * cos(a) + y * sin(a), y * cos(a) - x * sin(a)], egg = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
const BIG = {
  petal: blob(17, 17, (x, y) => { if (hypot(x, y) < 1.5) return 'y'; for (let i = 0; i < 5; i++) { const [u, v] = turnTo(x, y, (i / 5) * TAU - PI / 2); if (egg(u, v, 4, 0, 3.3, 2.7) && !(u > 6.2 && abs(v) < 0.8)) return u < 2.7 ? 'p' : v > 1.1 ? 'p' : 'P'; } }),
  clover: blob(17, 19, (x, y) => { const Y0 = y + 1.6; if (y > 0 && y < 8.4 && abs(x - 1.3 * sin(y * 0.36)) < 0.75) return 'v'; for (let i = 0; i < 4; i++) { const [u, v] = turnTo(x, Y0, (i / 4) * TAU + PI / 4); if (u > 0 && (hypot(u - 4.7, v - 1.75) < 2.35 || hypot(u - 4.7, v + 1.75) < 2.35 || (u < 4.7 && abs(v) < u * 0.72))) return abs(v) < 0.55 && u < 5.6 ? 'v' : u > 5.4 || hypot(u - 4.7, abs(v) - 1.75) < 0.9 ? 'u' : 'V'; } if (hypot(x, Y0) < 1.2) return 'v'; }),
  shell: blob(17, 16, (x, y) => { const Y0 = 5 - y, r = hypot(x, Y0 * 0.72), a = atan2(x, Y0 * 0.72); if (y > 3.8 && y < 7 && abs(x) < 3.2 - max(0, y - 5.4) * 0.4) return y > 5.6 ? 'p' : 'B'; if (y < 5 && abs(a) < 1.3 && r < 8 - 0.7 * abs(cos(a * 6.6))) return abs(((a * 2.1 + 40.5) % 1) - 0.5) < 0.17 && r < 7.2 ? 'p' : r > 6.6 ? 'W' : r > 3.6 && r < 4.8 ? 'B' : 'P'; }),
  feather: blob(17, 17, (x, y) => { const [u, v] = turnTo(x, y, -PI / 4 - 0.06), w = 2.9 * Math.sqrt(max(0, 1 - ((u - 1.6) / 6.9) ** 2)); if (abs(v) < 0.5 && u < 7.6 && u > -9.4) return u < -4.6 ? 'n' : 's'; if (u > -5 && abs(v) < w && !(v > 0.4 && abs(u - 0.6) < 0.55 && v > 1) && !(v < -0.4 && abs(u - 3.6) < 0.5 && v < -1.1)) return v > 0 ? (u + v) % 2.4 > 1.6 ? '6' : 'W' : (u - v + 20) % 2.4 > 1.4 ? '5' : '6'; }),
  maple: blob(17, 17, (x, y) => { if (y > 3 && y < 8.2 && abs(x + 0.35 * (y - 3) * 0.4) < 0.7) return 'n'; const Y0 = y - 1.6, r = hypot(x, Y0); let a = atan2(x, -Y0); const lobe = [[0, 9], [1.02, 8], [-1.02, 8], [2.02, 5.6], [-2.02, 5.6]].reduce((m, [c, l]) => { const d = abs(((a - c + 3 * PI) % TAU) - PI); return max(m, l * max(0, 1 - (d / 0.62) ** 1.25)); }, 2.9); if (r < lobe) return [0, 1.02, -1.02].some((c) => abs(((a - c + 3 * PI) % TAU) - PI) * r < 0.55 && r < 7) ? 'o' : x > 0 ? 'r' : r < 3 ? 'o' : 'r'; }),
  acorn: blob(15, 18, (x, y) => { if (y < -6 && y > -9 && abs(x - 0.4) < 0.8) return 'm'; if (egg(x, y, 0, -2.6, 6.4, 3.9) && y < -0.6) return (floor(x + 20) + floor(y + 20)) % 2 ? 'm' : 'd'; if ((egg(x, y, 0, 0.4, 5.1, 6.8) && y >= -0.6) || (y > 5 && y < 8.2 && abs(x) < 0.7)) return x < -2.1 && y < 3 ? 'w' : x < 1.4 ? 'l' : 'n'; }),
  ginkgo: blob(17, 17, (x, y) => { const Y0 = y - 4.4, r = hypot(x, Y0), a = atan2(x, -Y0); if (y > 3.6 && y < 8.4 && abs(x - 0.25 * (y - 4)) < 0.65) return 'V'; if (abs(a) < 1.24 && r < 11.4 - 0.7 * abs(sin(a * 7)) && !(abs(a) < 0.1 && r > 6.4)) return r > 9.8 ? 'C' : abs(((a * 3.4 + 40) % 1) - 0.5) < 0.17 ? 'o' : 'y'; }),
  cone: blob(15, 18, (x, y) => { if (y < -7 && abs(x) < 0.7) return 'n'; const w = 5.9 * Math.sqrt(max(0, 1 - ((y - 0.8) / 7.8) ** 2)) * (y < -2 ? 0.94 : 1), row = floor((y + 8) / 2.2), f = ((y + 8) / 2.2) % 1, c = abs((((x + (row % 2) * 1.6) / 3.2 + 40) % 1) - 0.5); if (abs(x) < w) return f > 0.62 ? 'd' : c > 0.4 ? 'd' : f < 0.3 ? 'l' : 'n'; }),
  berry: blob(18, 16, (x, y) => { if (egg(x, y, -3.1, 3.4, 3.5, 3.5)) return egg(x, y, -4.2, 2.1, 1.1, 1.1) ? 'W' : x + y > 1.6 ? 'R' : 'r'; if (egg(x, y, 3.5, 3.8, 3.5, 3.5)) return egg(x, y, 2.4, 2.5, 1.1, 1.1) ? 'W' : x + y > 8.6 ? 'R' : 'r'; for (const m of [1, -1]) { const [u, v] = turnTo(x * m - 0.4, y + 1.8, -0.42), w = 2.7 * sin(PI * max(0, min(1, (u - 0.2) / 8))) + 0.5 * abs(sin(u * 1.6)); if (u > 0.2 && u < 8.2 && abs(v) < w) return abs(v) < 0.5 ? 'v' : v < 0 ? 'u' : 'V'; } if (abs(x) < 0.7 && y > -7 && y < 0) return 'n'; }),
  snowman: null,
  wish: blob(19, 18, (x, y) => { const Y0 = y - 0.9, r = hypot(x, Y0), a = atan2(x, -Y0), d = abs((((a + 5 * TAU) / (TAU / 5)) % 1) - 0.5) * 2, edge = 3.9 / (1 - 0.575 * d ** 0.9); if (r < edge) return r < 3 ? 'W' : r > edge - 1.5 && x + Y0 > 1 ? 'o' : 'y'; }),
  pebble: blob(17, 13, (x, y) => { const [u, v] = turnTo(x, y, -0.12); if (((abs(u) / 7.4) ** 2.4 + (abs(v) / 5) ** 2.4) < 1) return abs(u - 1.8 + v * 0.5) < 1 ? 'W' : v < -2 ? 'g' : v > 2 || u > 5.4 ? 's' : 'h'; }),
};
/** 灯光照到的地上：一摊淡淡的亮 */
const pool = (w, h, c) => { const o = board(w, h); for (let y = 0; y < h; y++) { const q = (y + 0.5 - h / 2) / (h / 2), n = round((w / 2) * Math.sqrt(1 - q * q)); o.box(w / 2 - n, y, n * 2, 1, c); } return o.rows(); };
export const PROPS = { ...S, ...Object.fromEntries(['scope1', 'scope2', 'scope3'].map((n) => [n + 'l', flip(S[n])])), _frame: frame(), _leaf2: leaf(16), _leaf1: leaf(9, 2), _leaf0: leaf(4, 3), _leafb2: flip(leaf(16)), _leafb1: flip(leaf(9, 2)), _leafb0: flip(leaf(4, 3)), _rod: [`k${'n'.repeat(44)}k`, `k${'m'.repeat(44)}k`], _pot: ['..V.u..', 'u.VuV.V', '.uVvVu.', '..kvk..', '.knlmk.', '.knnmk.', '..kkk..'], _pot2: ['.V..u..', '.uVuVV.', 'u.VvVu.', '..kvk..', '.knlmk.', '.knnmk.', '..kkk..'],
  _doorway: doorway(), _door3: door(26), door3: door(26), _door2: door(14, 2), door2: door(14, 2), _door1: door(5, 3), door1: door(5, 3), radio0: radio(false), radio1: radio(true), _pool: pool(44, 12, 'y'), _poolw: pool(44, 12, 'W'), _shade: pool(38, 6, 'E'), _shade2: pool(20, 4, 'E'), _none: ['.'], _wick: S.wick, _warm: pool(17, 5, 'y'), _slit: ['.oooooooooooooooooooo.', 'oyyyyyyWWWWWWWWyyyyyyo', '.oyyyyyyyyyyyyyyyyyyo.', '...oooyyyyyyyyyyooo...', '.......oooooooo.......'] };
Object.assign(PROPS, TOYS, FEST);      // 铺盖、手影、鱼竿那一批，在 toys.js；倒数的数字和烟花，在 fest.js
for (const [k, v] of Object.entries(SKY)) { PROPS['_sky' + k] = sky(...v); PROPS['_out' + k] = outside(v[0], v[1], ...PAST[k]); }
for (let i = 0; i < 6; i++) { PROPS['_cur' + i] = curtain(i / 6, 1); PROPS['_curb' + i] = flip(curtain((i + 2.4) / 6, 0.9)); PROPS['_curs' + i] = curtain(i / 6, 0.42); PROPS['_curbs' + i] = flip(curtain((i + 1.6) / 6, 0.36)); } PROPS._cur = curtain(0, 0); PROPS._curb = flip(curtain(0, 0));
for (let i = 1; i <= 8; i++) { PROPS['_draww' + i] = trace(WIN.w, WIN.h, i / 8); PROPS['_drawd' + i] = trace(DOOR.w, DOOR.h, i / 8); PROPS['_drawb' + i] = trace(BED.w, BED.h, i / 8); }
/** 这个月份、这个钟点，外头是什么天。冬天黑得早，夏天黑得晚 */
export const skyAt = (hour, month) => { const cold = month >= 11 || month <= 2, hot = month >= 5 && month <= 8, up = cold ? 7 : hot ? 5 : 6, down = cold ? 16 : hot ? 19 : 17; return hour < up || hour >= down + 2 ? 'night' : hour < up + 1 ? 'dawn' : hour < down ? 'day' : 'dusk'; };
export const seasonOf = (month) => (month >= 3 && month <= 5 ? 'spring' : month >= 6 && month <= 8 ? 'summer' : month >= 9 && month <= 11 ? 'autumn' : 'winter');
/** 出门一趟，兜里揣回来什么 */
export const FINDS = { spring: ['petal', 'clover', 'feather', 'pebble'], summer: ['shell', 'clover', 'feather', 'pebble'], autumn: ['maple', 'acorn', 'ginkgo', 'feather'], winter: ['snowman', 'cone', 'berry', 'feather'] };
for (const f of new Set([...Object.values(FINDS).flat(), 'wish'])) { PROPS['_' + f] = S[f]; PROPS['big' + f] = BIG[f] ?? S.man; }      // 捡回来的，下回开窗的时候摆在窗台上
/** 风里带着什么 */
export const DRIFT = { spring: ['blow1', 'blow2'], summer: ['green1', 'green2'], autumn: ['leaf1', 'leaf2'], winter: ['snow1', 'snow2'] };
