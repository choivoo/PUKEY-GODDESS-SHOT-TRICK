// 모든 것을 dist/index.html 파일 하나로 묶는다 (글꼴, 엔진, 통신까지 포함)
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const debug = process.argv.includes('--debug'); // 자동 점검용 빌드
const dir = debug ? 'node_modules/.debug' : 'dist';
const js = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', charset: 'utf8', write: false, legalComments: 'inline',
  define: { DEBUG: String(debug) },
});
const font = `data:font/woff2;base64,${readFileSync('assets/Galmuri14.woff2').toString('base64')}`;
const css = readFileSync('src/style.css', 'utf8').replace('/*FONT*/', () => font);
const html = readFileSync('src/index.html', 'utf8')
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => js.outputFiles[0].text.replaceAll('</script', '<\\/script'));
mkdirSync(dir, { recursive: true });
writeFileSync(`${dir}/index.html`, html);
const mb = Buffer.byteLength(html) / 1048576;
console.log(`${dir}/index.html ${mb.toFixed(2)} MB`);
if (mb > 4) throw new Error('4MB 를 넘었다');
