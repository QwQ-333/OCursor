// 把你的角色拍成小程序能用的两个文件：node bake.mjs [角色文件] [出到哪个文件夹]，默认拍旁边的 character.js，出到这里
//   一百零八套动作、十六个方向，四千七百来张，看电脑快慢，几分钟到十来分钟。中途关掉也没关系，再跑一遍会接着拍；只改了角色文件才会重拍
//   出来 character.png 和 character.json，两个一起放到「栖迟光标.exe」旁边，屏幕上的就换成你的角色了。网页上也能打开
import { spawn } from 'node:child_process'; import { existsSync, statSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { resolve } from 'node:path';
const near = (f) => { for (const d of ['../src/', '../../']) { const u = new URL(d + f, import.meta.url); if (existsSync(u)) return fileURLToPath(u); } throw new Error('找不到文件：' + f); }, here = fileURLToPath(new URL('.', import.meta.url));
const file = resolve(process.argv[2] ?? here + 'character.js'), out = resolve(process.argv[3] ?? here); if (!existsSync(file)) { console.log('文件不存在：' + file); process.exit(1); }
const t0 = Date.now(), p = spawn(process.execPath, [near('moves/bake.mjs'), out, '--oc', file], { stdio: ['ignore', 'pipe', 'inherit'] }); let said = '';
p.stdout.on('data', (d) => { said += d; const m = [...said.matchAll(/(\d+)\/(\d+) (\d+) 秒/g)].pop(); if (m && process.stdout.isTTY) process.stdout.write(`\r正在生成 ${m[1]} / ${m[2]} `); });
p.on('close', (code) => { if (code || !existsSync(`${out}/character.json`)) { console.log(said); process.exit(code || 1); } console.log(`\n已生成，用时 ${Math.round((Date.now() - t0) / 1000)} 秒：\n  ${resolve(out, 'character.png')}（${(statSync(`${out}/character.png`).size / 1024).toFixed(0)} KB）\n  ${resolve(out, 'character.json')}\n将这两个文件放到 OCursor 程序所在的文件夹，即可替换角色。`); });
