# 2분짜리 눈 — 시 뮤직비디오

지은이 **최선유** · 길이 2분 0초 · 3840×2160 · 24fps

그림·움직임·음악·효과음이 모두 코드입니다. 낭송만 음성 합성(ElevenLabs) 녹음을 씁니다.

| 파일 | 내용 |
|---|---|
| `src/engine.js` | 2D 그림 엔진 (붓터치, 알갱이 명암, 크레용, 손글씨 자막) |
| `src/kid.js` | 등장인물 리그 (고개 돌리기·올려다보기·달리기) |
| `src/art.js` | 하늘, 학교, 나무, 운동장, 싸라기눈 |
| `src/scenesA.js`, `src/scenesB.js` | 장면 |
| `src/main.js` | 타임라인, 전환, 종이 질감 |
| `src/hits.js` | 눈이 유리창을 때리는 순간 (그림과 소리가 함께 사용) |
| `audio/build.py` | 낭송 편집, 작곡, 효과음, 믹스 |

## 다시 만들기

Node + Playwright, ffmpeg(rubberband), fluidsynth, Python(`numpy scipy soundfile librosa mido pyloudnorm`)이 필요합니다.
피아노 샘플은 npm `@audio-samples/piano-velocity3/5/8`, 나머지 악기는 `MuseScore_General.sf3`입니다.

```sh
python audio/build.py node_modules/@audio-samples /path/MuseScore_General.sf3
node render.mjs shot 5,36,58 1 shots      # 정지화면 확인
node render.mjs video 0 2880 2 video.mp4  # 배율 2 = 4K
ffmpeg -i video.mp4 -i audio/mix.wav -c:v copy -c:a aac -b:a 256k out.mp4
```
