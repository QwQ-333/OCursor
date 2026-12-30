// 例子二：帽子太大的小女巫
export default {
  name: '夜见',
  colors: { skin: '#e6bda4', hair: '#7a5aa8', night: '#3b3460', gold: '#e0ac55', wine: '#a04a62', white: '#ddd8ea', eye: '#2a1f3a', blush: '#d98a90' },
  body: { skin: 'skin', pants: 'white', shoes: 'night', soles: 'gold' },
  hair: { style: 'bob', bangs: 'straight', tied: 'low', color: 'hair', tie: 'gold' },
  hat: { kind: 'witch', color: 'night', band: 'gold' },
  eyes: { style: 'tall', color: 'eye' }, blush: 'blush',
  clothes: [
    { wear: 'coat', color: 'night', second: 'wine', trim: 'gold', length: 5, wide: 1.12, skirt: true, belt: true, folds: 6 },
    { wear: 'sleeves', color: 'night', cuff: 'gold', wide: 1.05, flare: 1.4 }, { wear: 'collar', color: 'white', high: 0.9 }, { wear: 'cape', color: 'wine', lining: 'gold', length: 10, wide: 0.8 },
  ],
};
