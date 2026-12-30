// npm test: bài kiểm cầu nối. Các bài độc lập chạy song song; bài gửi video đo thời gian nên chạy riêng sau cùng.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const root = path.join(import.meta.dirname, '..'), dir = 'bridge/test/', all = fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.test.mjs')).map(f => dir + f);
const run = (files, n) => spawnSync(process.execPath, ['--test', '--test-reporter=spec', `--test-concurrency=${n}`, ...files], { cwd: root, stdio: 'inherit' }).status ?? 1;
const first = run(all.filter(f => !f.includes('media')), 4), last = run(all.filter(f => f.includes('media')), 1);
process.exitCode = first || last;
