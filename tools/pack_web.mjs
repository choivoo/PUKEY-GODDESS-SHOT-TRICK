// 블렌더가 내보낸 GLB/동작 데이터를 양자화해 웹용 JSON(base64)으로 묶는다.  공개 공유 때 이진 파일이 막히는 호스팅에서도 열린다.
//   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
//   node tools/pack_web.mjs <mannequins.glb·clips.bin·data.json 폴더> <지팡이 GLB 폴더> web
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, weld } from '@gltf-transform/functions';
import fs from 'node:fs';

const [body, wands, web] = process.argv.slice(2), io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS);
const put = (name, bytes) => fs.writeFileSync(`${web}/${name}.json`, JSON.stringify({ base64: Buffer.from(bytes).toString('base64') }));
async function pack(src, name) {
  const d = await io.read(src);
  await d.transform(dedup(), weld(), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeWeight: 8 }), prune());
  put(name, await io.writeBinary(d));
}
fs.mkdirSync(`${web}/wands`, { recursive: true });
await pack(`${body}/mannequins.glb`, 'mannequins'), put('clips', fs.readFileSync(`${body}/clips.bin`)), fs.copyFileSync(`${body}/data.json`, `${web}/data.json`);
for (let i = 1; i <= 35; i++) { const n = String(i).padStart(2, '0'); await pack(`${wands}/${n}.glb`, `wands/${n}`); }
