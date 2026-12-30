// 料子。每种五档，从亮到暗，都是正午太阳底下的颜色；别的时候的颜色由 day.js 换算，不用每个钟点配一套。
const ramp = (s) => s.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
const list = [
  // 编号从 1 起；accent：点缀色，换光时偏色少染一点，不然夜里全变成蓝的
  ['FLOOR', 'd3cab3 b9b09a 9f9788 7b7976 545a67'],
  ['TILE', 'c9bea8 ada18b 91867a 6f6b6c 4d5260'],
  ['PLASTER', 'e3e8d6 bfcdbd 98aea7 6d8689 465b69'],
  ['BRICK', 'd6a183 b57e66 925f52 6c4648 473442'],
  ['STEEL', 'b3c4c8 7f97a1 587080 3b4f64 253449'],
  ['RUST', 'dda06d b97547 8f543b 673d3b 42303a'],
  ['WOOD', 'e0b880 bb8c5c 936849 6b4c43 463741'],
  ['CLOTH', 'fffaf0 f3ede1 dcdad5 b9bec6 8c96a8'],
  ['CLOTH2', 'dfe9ea b7cdd6 8fabbd 66829b 465c78'],
  ['LEAF', 'd0d884 9fb75f 6d914f 47694d 2d4849', 1],
  ['DRY', 'ead398 cba96a a27f52 735c49 4a4244', 1],
  ['HAIR', 'fffdf4 f4efe7 d6dae3 a9b5cc 7b89ab', 1],
  ['COAT', '6388b0 456690 304b74 213657 141f3c', 1],
  ['SKIN', 'ffdcb6 f1b488 d28a6b a2645b 71474f', 1],
  ['DARK', '646e8e 454e6e 2f3654 202540 14172a', 1],
  ['TAG', 'ffd490 ffa850 e3752f ab4c2d 702f2d', 1],
  ['GLASS', 'c4e2df 7fafb9 4a7d91 2d556e 1e3850'],
  ['RED', 'f0a588 d46d54 ad4742 7c3340 4d2639', 1],
  ['YELLOW', 'ffe49a eec15e cb983f 946b3c 5d463c', 1],
  ['FEATHER', 'f6f1e6 c9c3bd 958f95 635f70 3c3b4d', 1],
  ['INK', '3a4362 2a3252 1d2342 141933 0d1124', 1],
  ['MOSS', 'b9c07a 8fa060 687f52 4a6350 344a4c'],
  ['TANK', 'd9ddcf acbbb4 84999b 5d7382 3d4f64'],
  // 屋里用的
  ['PLANK', 'cfae88 ab8967 85684f 5f4c4a 40373f'],
  ['PAINT', 'b7bdae 96a199 6f8083 506370 384657'],
  ['IRON', '78828c 545f6b 3b4452 292f3f 1b1f2d', 1],
  ['PATCH', 'c9b8c4 a08ba0 786680 554a66 39344c'],
];
export const MATS = [null, ...list.map(([n, c, a]) => ({ ramp: ramp(c), accent: !!a, cloth: n.startsWith('CLOTH') }))];
export const M = Object.fromEntries(list.map(([n], i) => [n, i + 1]));
