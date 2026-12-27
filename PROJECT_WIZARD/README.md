# PROJECT WIZARD

직접 촬영한 영상 10개를 Python / GLSL / Blender로 합성해 만든 비공식 팬메이드 마법 영상입니다. 영상 생성형 AI 서비스와 영화 음원은 쓰지 않았습니다. 음악과 효과음은 모두 코드로 합성했고, 주문 외침은 출연자 본인의 촬영본 음성입니다.

> 촬영 원본, 인물 매트, 완성 영상은 얼굴이 나오는 개인 자료라 저장소에 포함하지 않습니다(`.gitignore`).

## 결과물 (`Final/`)
| 파일 | 내용 |
|---|---|
| `PROJECT_WIZARD_FINAL.mp4` | 본편 1920×1080 30fps |
| `PROJECT_WIZARD_TRAILER.mp4` | 예고편 |
| `PROJECT_WIZARD_SHORTS.mp4` | 세로 1080×1920 |
| `PROJECT_WIZARD_POSTER.png` | 포스터 2000×3000 |
| `Spells/*.mp4` | 주문별 데모 |
| `VFX_Alpha/*.mov` | 투명 배경 특수효과 (ProRes 4444) |

## 준비
```bash
pip install -r requirements.txt          # Python 3.11+
apt install ffmpeg libegl1 libegl-mesa0 libgl1-mesa-dri   # GPU가 없으면 소프트웨어 GL로 동작
```
1. 원본을 `Input_Photos/`에 넣습니다.
2. `./prepare.sh` — 30fps 작업용 사본과 48kHz 음성을 만듭니다(원본은 읽기만 합니다).
3. `Masks/rvm.onnx`(Robust Video Matting)를 받은 뒤 `python Masks/make_mattes.py P03 … P10`
4. `python Tracking/track.py P02 … P10` — `Tracking/keys.json`의 확인된 좌표 사이를 추적합니다.

5. 배경(저장소에는 없음, bpy 필요): `for c in duel center low left right close; do python Blender/hall.py $c Scenes/bg/$c.png 14 2048 1152; done`

## 실행
```bash
./run_all.sh                                   # 전체 빌드
python render.py list                          # 샷 목록
python render.py frame 12_avada 3.0 out.png    # 한 프레임 확인
python render.py shot 12_avada                 # 이 샷만 다시 렌더
python render.py --vertical shot 12_avada      # 세로 / --alpha 투명 배경 / --q LOW|HIGH|ULTRA
python edit.py audio main trailer shorts spells alpha
python verify.py Final/*.mp4                   # 디코드·길이·검은 화면·정지 화면·음량 검사
```
주문의 색, 강도, 입자 수, 크기는 `config.json`에서 바꿉니다.

## 구조
- `Engine/core.py` — GL 렌더러, 입자, 번개, 인물 합성·재조명, 배경 시차, 블룸, 왜곡, 색보정, 자막
- `VFX/spells.py` — 광선, 불, 연기, 방패, 물 구체, 번개, 수사슴
- `Shaders/` — GLSL, `Scenes/shots.py` — 샷 30개, `Audio/score.py` — 음악과 효과음
- `Blender/` — 고딕 홀, 수사슴 (`.py` 생성 스크립트 + `.blend`)
- `edit.py` 편집, `poster.py` 포스터, `verify.py` 검증
