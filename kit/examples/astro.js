// 例子三：迷路的宇航员
export default {
  name: '七号',
  colors: { skin: '#c98f74', hair: '#3c3350', suit: '#d6dbe6', blue: '#4f7fb8', orange: '#e58a45', grey: '#7c86a0', eye: '#221c30' },
  body: { skin: 'skin', hands: 'grey', pants: 'suit', shoes: 'grey', soles: 'orange' },
  hair: { style: 'short', bangs: 'swept', color: 'hair', bangsOnly: true },
  hat: { kind: 'helmet', color: 'suit', band: 'blue' },
  eyes: { style: 'tall', color: 'eye' },
  clothes: [
    { wear: 'coat', color: 'suit', trim: 'blue', second: 'orange', belt: true, length: 1, wide: 1.1, puff: 3, folds: 2, deep: 0.02, flare: 0.1 },
    { wear: 'sleeves', color: 'suit', cuff: 'blue', wide: 1.2 }, { wear: 'bag', color: 'grey', flap: 'orange', size: 1.05 },
  ],
  parts: [{ on: 'chest', ball: [4.3, -4.4, 1.6], size: [0.7, 1, 1], color: 'orange' }, { on: 'head', rod: [[-1, 9, -5], [-2, 14, -6]], r: [0.45, 0.4], color: 'grey' }, { on: 'head', ball: [-2, 14.6, -6], size: 1.2, color: 'orange' }],
};
