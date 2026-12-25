// 대본 → supabase/seed 마이그레이션 SQL + 캐릭터 초상화
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { fileURLToPath } from 'node:url';
import { SCENES, timeline } from './lib/scenes.mjs';
import { drawCharacter, headY, mixc } from './lib/rig.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)); mkdirSync(root + 'public/clips/chars', { recursive: true });
const uuid = (s) => { const h = createHash('sha256').update('kdub:' + s).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const q = (s) => s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`;
const clips = [], chars = [], segs = [];
SCENES.forEach((s, i) => {
  const id = uuid(s.slug), tl = timeline(s), tags = [...new Set([...s.tags, `${s.chars.length}인`, '오리지널'])];
  clips.push(`(${q(id)},${q(s.slug)},${q(s.title)},${q(s.desc)},${q(s.category)},array[${tags.map(q)}],${q(s.game)},'K-DUB PARTY','코드로 직접 제작한 오리지널 모션그래픽과 음악',${q(`site:clips/${s.slug}.mp4`)},${q(`site:clips/${s.slug}.jpg`)},'keep',${Math.round(tl.duration * 1000)},true,'public','approved',${s.chars.length},now()-interval '${i} minutes')`);
  s.chars.forEach((c, k) => {
    const cid = uuid(`${s.slug}/${c.id}`); chars.push(`(${q(cid)},${q(id)},${q(c.name)},${q(c.desc)},${q(c.color)},${q(`site:clips/chars/${s.slug}-${c.id}.webp`)},${k})`);
    const cv = createCanvas(192, 192), x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 192, 192); g.addColorStop(0, c.color); g.addColorStop(1, mixc(c.color, '#1b0f3f', .75)); x.fillStyle = g; x.fillRect(0, 0, 192, 192);
    const hum = !c.look.type, z = hum ? .98 : c.look.type === 'dragon' ? .74 : .8; x.translate(96, hum ? 112 : 104); x.scale(z, z); x.translate(0, -headY(c.look) ); if (hum) x.translate(0, -4); drawCharacter(x, c.look, { t: 1, expr: 'happy', mouth: .5 }); writeFileSync(`${root}public/clips/chars/${s.slug}-${c.id}.webp`, cv.toBuffer('image/webp', 86));
  });
  tl.items.filter((x) => !x.ins).forEach((x, k) => segs.push(`(${q(uuid(`${s.slug}#${k}`))},${q(id)},${q(uuid(`${s.slug}/${x.c}`))},${Math.round(x.t0 * 1000)},${Math.round(x.t1 * 1000)},${q(x.text)},${q(x.dir)},${k})`));
});
// 공식 PV 는 허가 전까지 링크·메타데이터만. 영상 파일은 호스팅하지 않는다.
const off = [['원신', '원신 공식 PV · 캐릭터 영상', 'HoYoverse', 'https://www.youtube.com/@GenshinImpact_KR', ['원신', 'Genshin', '호요버스', '판타지']], ['붕괴: 스타레일', '붕괴: 스타레일 공식 PV · 애니메이션', 'HoYoverse', 'https://www.youtube.com/@Honkaistarrail_kr', ['스타레일', '붕스', 'Honkai', '호요버스', 'SF']], ['젠레스 존 제로', '젠레스 존 제로 공식 PV · 에이전트 영상', 'HoYoverse', 'https://www.youtube.com/@ZZZ_KO', ['젠존제', '젠레스', 'ZZZ', '호요버스', '액션']]];
writeFileSync(root + 'supabase/migrations/20261225000003_original_content.sql', `-- 자동 생성: node content/seed.mjs (장면 ${SCENES.length}개, 대사 ${segs.length}줄)
insert into public.clips (id,slug,title,description,category,tags,game_title,rights_holder,rights_note,video_path,poster_path,audio_mode,duration_ms,media_verified,visibility,status,character_count,published_at) values
${clips.join(',\n')};
insert into public.clip_characters (id,clip_id,name,description,color,image_path,sort) values
${chars.join(',\n')};
insert into public.dialogue_segments (id,clip_id,character_id,start_ms,end_ms,text,direction,sort) values
${segs.join(',\n')};
insert into public.official_titles (game_title,title,rights_holder,official_url,tags) values
${off.map((o) => `(${q(o[0])},${q(o[1])},${q(o[2])},${q(o[3])},array[${o[4].map(q)}])`).join(',\n')};
`);
writeFileSync(root + 'content/manifest.json', JSON.stringify(SCENES.map((s) => { const tl = timeline(s); return { slug: s.slug, title: s.title, category: s.category, chars: s.chars.length, seconds: +tl.duration.toFixed(1), lines: tl.items.filter((x) => !x.ins).length }; }), null, 1));
console.log(SCENES.length, 'scenes', chars.length, 'characters', segs.length, 'lines');
