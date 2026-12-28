// 유튜브 공식 임베드 플레이어. 소리는 유튜브가 틀고, 게임은 재생 위치만 따라간다.
import { SmoothClock } from './clock.js';
import { save } from './store.js';

let api;
function loadApi() {
  api ||= new Promise((ok, no) => {
    if (window.YT?.Player) return ok(window.YT);
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { api = null; no(new Error('유튜브에 연결하지 못했어요.')); };
    document.head.append(s);
  });
  return api;
}

const ERRORS = {
  2: '유튜브 주소가 올바르지 않아요.',
  5: '이 영상은 여기서 틀 수 없어요.',
  100: '삭제됐거나 비공개인 영상이에요.',
  101: '올린 사람이 다른 사이트 재생을 막아둔 영상이에요. 다른 영상(가사 영상 등)을 골라주세요.',
  150: '올린 사람이 다른 사이트 재생을 막아둔 영상이에요. 다른 영상(가사 영상 등)을 골라주세요.',
  153: '파일로 연 게임에서는 유튜브가 막혀요. 인터넷 주소로 접속해서 해주세요.',
};

export class YouTubeTrack {
  constructor(host) {
    this.host = host;
    this.clock = new SmoothClock({ gain: 0.15, snap: 0.25 });
    this.state = 'idle';
    this.onEnd = () => {};
    this.onError = () => {};
  }
  async load(id) {
    if (location.protocol === 'file:') throw new Error(ERRORS[153]);
    const YT = await loadApi();
    this.host.replaceChildren(document.createElement('div'));
    await new Promise((ok, no) => {
      const timer = setTimeout(() => no(new Error('유튜브 영상이 열리지 않아요.')), 20000);
      this.player = new YT.Player(this.host.firstChild, {
        videoId: id, width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0, fs: 0, disablekb: 1, origin: location.origin },
        events: {
          onReady: () => { clearTimeout(timer); this.player.setVolume(save.music); ok(); },
          onError: (e) => {
            clearTimeout(timer);
            const err = new Error(ERRORS[e.data] || '유튜브 재생 오류가 났어요.');
            no(err);
            this.onError(err);
          },
          onStateChange: (e) => {
            this.state = { 0: 'end', 1: 'play', 2: 'pause', 3: 'wait' }[e.data] || this.state;
            if (e.data === 0) this.onEnd();
          },
        },
      });
    });
  }
  get duration() { return this.player?.getDuration?.() || 0; }
  get title() { return this.player?.getVideoData?.().title || ''; }
  get author() { return this.player?.getVideoData?.().author || ''; }
  start() { this.clock.reset(); this.player.seekTo(0, true); this.player.playVideo(); }
  now() {
    const raw = this.player?.getCurrentTime?.() ?? 0;
    return this.clock.tick(raw, performance.now() / 1000, this.state === 'play');
  }
  pause() { this.player.pauseVideo(); }
  resume() { this.player.playVideo(); }
  stop() {
    try { this.player?.destroy(); } catch { /* 이미 사라짐 */ }
    this.player = null;
    this.host.replaceChildren();
    this.state = 'end';
  }
}
