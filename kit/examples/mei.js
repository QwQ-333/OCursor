// 例子四：戴圆眼镜的女孩。旁边的 mei-设定图.png 是照着捏的那张图
export default {
  name: '莓莓',
  colors: { skin: '#f6d9c4', hair: '#c96f8f', cream: '#f2e6cc', red: '#a83a4a', teal: '#2f5f6b', green: '#5a8f4e', gold: '#e8b44c', boot: '#6b4630', frame: '#3b2b2b', glass: '#fff8f0', eye: '#3a5f3a', blush: '#f0a7a0' },
  body: { skin: 'skin', pants: 'teal', shoes: 'boot', soles: 'boot' },
  hair: { style: 'bob', bangs: 'blunt', tied: 'buns', color: 'hair', tie: 'gold' },
  eyes: { style: 'tall', color: 'eye' }, blush: 'blush', glasses: { kind: 'round', color: 'frame', lens: 'glass' },
  clothes: [
    { wear: 'coat', color: 'cream', pattern: 'bands', second: 'red', bib: 'teal', buckle: 'gold', length: 0.4, folds: 0, flare: 0.1, corner: false },
    { wear: 'sleeves', color: 'cream', pattern: 'bands', second: 'red', cuff: 'cream' },
    { wear: 'scarf', color: 'green', tail: 0, hang: 8, high: -0.8 },
  ],
};
