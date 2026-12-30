// 九身衣服全部拍一遍：node src/cursor/suits.mjs [只拍哪几身，逗号隔开]
//   改了动作（../moves/）或者衣服（wear.js）就跑一次。拍过的存着，只拍变了的；中途关掉也没关系，再跑一遍会接着拍。拍完再跑 closet.mjs、build.mjs
import { spawnSync } from 'node:child_process'; import { copyFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const SUITS = ['plain', 'rain', 'cape', 'winter', 'nap', 'summer', 'gown', 'festive', 'dino'], here = (f) => fileURLToPath(new URL(f, import.meta.url));
for (const n of process.argv[2]?.split(',') ?? SUITS) {
  const out = here(n === 'plain' ? '.' : `../../out/suits/${n}`), r = spawnSync(process.execPath, [here('../moves/bake.mjs'), out, ...(n === 'plain' ? [] : ['--wear', n])], { stdio: 'inherit' }); if (r.status !== 0) process.exit(r.status ?? 1);
  if (n !== 'plain') for (const e of ['png', 'json']) copyFileSync(`${out}/atlas.${e}`, here(`suits/${n}.${e}`)); console.log(n, '拍好了');
}
