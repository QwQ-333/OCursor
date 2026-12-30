// 你的角色写在这一个文件里。现在写的是「白模」：没有头发、没有脸、一身素白。
// 照着你自己的 OC 往上加，加一点就跑一次 node preview.mjs 看一眼。每一项能写什么，看 说明-给AI看.md。
export default {
  name: '白模',
  // 颜色：写一个，程序自己配出亮的暗的五档。名字随便起，下面用名字
  colors: { clay: 'ece2e6 c9bfd8 a196c0 786ea2 554b7e', joint: '5f549a 4a4082 393070 2c255c 221d4a' },
  body: { skin: 'clay', pants: 'clay', shoes: 'joint', soles: 'joint' },
  hair: { style: 'none' },
  eyes: { style: 'none' },
  clothes: [
    { wear: 'coat', color: 'clay', trim: 'joint', length: 1.2, folds: 0, deep: 0, flare: 0.2, corner: false },
    { wear: 'sleeves', color: 'clay', cuff: 'joint', cuffAt: 0.88 },
  ],
  parts: [
    { on: 'head', ball: [0, 0.6, 0], size: [7, 7.2, 6.9], color: 'clay', guide: 'joint' },
    { on: 'foreL', ball: [0, 0, 0], along: 0, size: 2.05, color: 'joint' }, { on: 'foreR', ball: [0, 0, 0], along: 0, size: 2.05, color: 'joint' },
    { on: 'shinL', ball: [0.2, 0, 0], along: 0, size: 2.05, color: 'joint' }, { on: 'shinR', ball: [0.2, 0, 0], along: 0, size: 2.05, color: 'joint' },
  ],
};
