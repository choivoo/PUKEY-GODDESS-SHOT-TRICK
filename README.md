# PUKEY-GODDESS-SHOT-TRICK

블렌더 파이썬 코드만으로 만든 **3D 마법 지팡이 35종 · 주문 70종 · 시전 마네킹** 과, 그것을 브라우저에서 돌려 보는 실시간 프리뷰입니다.
지팡이 모양, 주문 이름, 이펙트, 소리는 모두 이 저장소에서 새로 만든 것입니다 (외부 모델·텍스처·음원 없음).

영상: [`preview/reel.mp4`](preview/reel.mp4) (21초, 지팡이 35종 진열 + 대표 주문 8개)

## 웹 프리뷰

```
python -m http.server -d web 8000     # http://localhost:8000
```

주문과 지팡이를 골라 시전하고, 끌어서 돌려 보고, ½·¼배로 느리게 보거나 장면을 앞뒤로 넘길 수 있습니다.
three.js 는 jsDelivr 에서 불러옵니다.

## 블렌더

블렌더 5.x 에서 그대로 실행하거나 `pip install bpy numpy` 후 파이썬으로 실행합니다.

```
blender -b -P blender/build.py -- --blend out/reel.blend                          # 35종 진열 + 대표 주문 8개
blender -b -P blender/build.py -- --blend out/one.blend --spell voidra --wand 19  # 원하는 주문 × 지팡이
python  blender/render.py out/one.blend out/frames 1 120 --samples 12 --fast      # PNG 연속 렌더
python  blender/catalog.py --blend out/wands.blend                                # 지팡이 35종만
```

| 파일 | 하는 일 |
|---|---|
| `blender/wand.py`, `wands.py` | 1번 지팡이(고정밀)와 35종 설계표·부품(폼멜, 손잡이, 가드, 몸통, 끝) |
| `blender/mannequin.py` | 관절 마네킹 메시·뼈대·IK |
| `blender/choreo.py` | 시전 동작 15종, 피격 반응 19종 |
| `blender/spells.py` | 주문 70종 설계표 (10계열 × 7) |
| `blender/fx.py` | 이펙트 부품 99종. 블렌더와 웹이 같은 코드를 씀 |
| `blender/vfx.py` | 이펙트 획을 블렌더 발광 메시로 굽기 |
| `blender/build.py`, `render.py`, `catalog.py` | 장면 조립, 렌더, 지팡이 카탈로그 |
| `blender/export_web.py`, `tools/py2js.py` | 웹용 동작·모델·이펙트 코드 내보내기 |
| `web/` | 프리뷰 페이지 (`engine.js` 리본 렌더러, `sound.js` 합성 효과음) |

### 쇼릴 영상 만들기

```
python blender/build.py --blend out/reel.blend
python blender/render.py out/reel.blend out/frames 1 614 --samples 8 --fast
node   tools/reel_sound.cjs out/reel.json out/reel.wav             # 효과음 (playwright 필요)
python tools/reel_video.py out/reel.json out/frames out/reel.wav out/reel.mp4 붓글씨.ttf 본문.ttf   # 자막 + 합치기 (Pillow, ffmpeg)
```

### 웹 데이터 다시 만들기

```
python tools/py2js.py blender/fx.py web/fx.js      # fx.py 를 고쳤을 때
python blender/export_web.py out/web               # 동작·주문표·마네킹
python blender/catalog.py --glb out/wands          # 지팡이
node tools/pack_web.mjs out/web out/wands web      # 양자화해서 web/ 의 JSON 으로 묶기
```
