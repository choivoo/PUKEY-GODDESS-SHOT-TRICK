# K-DUB PARTY

친구들과 역할을 나눠 각자 폰으로 녹음하면 한 편의 더빙 영상으로 합쳐 주는 한국어 웹 파티 게임입니다. 설치와 가입이 필요 없고 2~8명이 함께 합니다(혼자서도 가능).

- 진행 상황과 시험 결과: [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md)
- 운영 방법, 비용, 장애 대응: [docs/OPERATIONS.md](docs/OPERATIONS.md)

## 구조

```
브라우저 (React, Netlify)
  ├─ 읽기·상태 변경 ──▶ Supabase Postgres (RLS + 서버 함수)
  ├─ 방 변경 알림   ◀── Supabase Realtime (참가자만 구독)
  ├─ 녹음·팩 업로드 ──▶ Supabase Storage (비공개 버킷)
  └─ 합성 요청     ──▶ Edge Function `api` ──▶ 합성 작업자 (FFmpeg)
                                                Netlify 백그라운드 함수 또는 Docker
```

- 브라우저는 테이블을 직접 고칠 수 없습니다. 방장 권한, 중복 선택, 누락 검사는 모두 DB 함수가 판정합니다.
- 방 상태를 바꾸는 DB 함수는 **`rooms` 행을 가장 먼저 잠급니다**. 이 순서를 어기면 동시 저장 때 교착이 생깁니다.
- 합성 작업자는 비밀키를 갖지 않습니다. 작업마다 발급되는 1회용 토큰으로 필요한 파일 주소만 받습니다.

| 폴더 | 내용 |
|---|---|
| `src/` | 웹 앱 (`lib/audio.ts` 녹음·믹서, `pages/Booth.tsx` 녹음 화면, `pages/Editor.tsx` 팩 제작기) |
| `supabase/` | 마이그레이션, Edge Function |
| `worker/` | FFmpeg 합성 코드, 독립 서버, Dockerfile |
| `netlify/functions/` | 같은 합성 코드를 쓰는 백그라운드 함수 |
| `content/` | 기본 장면 24편의 대본과 렌더러 (그림·음악 모두 코드로 생성) |
| `tests/` | 단위, 통합, 브라우저 시험 |

## 로컬 실행

Node 22, Docker, Supabase CLI, `psql`이 필요합니다.

```bash
npm install
supabase start                       # 마이그레이션 자동 적용
cp .env.example .env.local           # supabase status 의 URL 과 publishable key 입력

psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "
insert into private.config values
 ('public_url','http://127.0.0.1:54321'),
 ('site_url','http://localhost:4173'),
 ('worker_url','http://<docker 게이트웨이, 예: 172.18.0.1>:8787/render'),
 ('maintenance_key','local-maint')"

API_URL=http://127.0.0.1:54321/functions/v1/api FFMPEG_PATH=node_modules/ffmpeg-static/ffmpeg npm run worker
npm run build && npm run preview     # http://localhost:4173
```

## 시험

```bash
npm run test:unit      # 오디오 계산, 실제 FFmpeg 합성
npm run test:db        # 로컬 Supabase 대상 권한·동시성·전체 흐름
npm run test:e2e       # 브라우저 2대 완료 조건 시나리오 (PAIR=pc,pc | pc,android | android,iphone)
node tests/e2e/eight.mjs        # 8명
node tests/e2e/resilience.mjs   # 끊김, 회전, 이탈, 권한 거부
node tests/e2e/studio.mjs       # 팩 제작, 검수, 승인
```

`test:db`, `studio.mjs`는 로컬 DB를 직접 바꾸므로 운영 환경에서 실행하지 마세요.

## 기본 장면

`content/lib/scenes.mjs`를 고친 뒤 `npm run content`(영상)와 `npm run content:seed`(DB 시드)를 실행합니다.

## 저작권

제3자 영상은 포함하지 않습니다. 원신, 붕괴: 스타레일, 젠레스 존 제로는 공식 채널 링크와 분류 정보만 있습니다. 글꼴 Pretendard와 Black Han Sans는 SIL OFL 1.1입니다.
