const KEY = 'dotbeat';
const defaults = {
  name: '', cast: 'domi', speed: 5, offset: 0, music: 80, sfx: 50,
  diff: 'normal', style: 'stage', best: {}, recent: [], tempo: {},
};
let data = { ...defaults };
try { data = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* 저장소를 못 쓰면 이번 판만 기억 */ }

export const save = data;
export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* 위와 같음 */ }
}
export function remember(song) {
  const { preview, buffer, file, ...keep } = song;
  if (song.src === 'file') return;
  data.recent = [{ ...keep, preview }, ...data.recent.filter((s) => s.key !== song.key)].slice(0, 30);
  persist();
}
