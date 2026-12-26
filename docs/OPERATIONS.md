# 운영 가이드

## 배포 순서

1. **Supabase**: `supabase/migrations`를 번호 순서대로 적용하고, Edge Function `api`를 JWT 검증 **끔**으로 배포합니다(함수가 직접 사용자를 확인하며, 합성 작업자는 1회용 토큰을 씁니다).
2. **Netlify**: 환경변수 `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`를 넣고 배포합니다. `service_role` 키는 넣지 않습니다.
3. **서버 설정**: SQL 편집기에서 실행합니다.

```sql
insert into private.config values
 ('public_url','https://<ref>.supabase.co'),
 ('site_url','https://<사이트>.netlify.app'),          -- 끝에 / 없이
 ('worker_url','https://<사이트>.netlify.app/internal/render'),
 ('maintenance_key', encode(extensions.gen_random_bytes(24),'hex')),
 ('admin_claim_sha256', encode(extensions.digest('<직접 정한 긴 코드>','sha256'),'hex'))
on conflict (key) do update set value=excluded.value;
```

4. **매시간 정리 예약**

```sql
create extension if not exists pg_cron; create extension if not exists pg_net;
select cron.schedule('kdub-cleanup','17 * * * *', $$
 select net.http_post(
  url := (select value from private.config where key='public_url')||'/functions/v1/api',
  headers := jsonb_build_object('content-type','application/json','x-maintenance-key',(select value from private.config where key='maintenance_key')),
  body := '{"action":"maintenance"}'::jsonb) $$);
```

## 운영자 지정

처음 한 명은 `내 정보 > 운영자이신가요?`에 위 코드를 입력합니다. 코드는 한 번 쓰면 사라집니다. 이후 검수와 신고 처리는 `/admin`에서 합니다. 서로 다른 3명이 신고한 팩은 확인 전에도 목록에서 내려갑니다.

## 보관 기간

| 자료 | 기간 |
|---|---|
| 녹음 원본 | 48시간 |
| 완성 영상 | 7일 |
| 쓰이지 않는 방 | 8일 |
| 팩 | 제작자가 지울 때까지 (1인 200MB) |

## 무료 한도와 예상 비용

2026년 12월 검색으로 확인한 공식 문서 기준입니다. 요금은 바뀌므로 결정 전에 원문을 확인하세요.

| 서비스 | 무료 한도 | 넘으면 |
|---|---|---|
| [Supabase Free](https://supabase.com/pricing) | DB 500MB, 저장 1GB, 전송 5GB/월, 함수 50만 회, 실시간 동시 접속 200 | 제한되거나 멈춤. 1주일 미사용 시 정지. 활성 프로젝트 2개까지 |
| [Netlify Free](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) | 월 300 크레딧. 운영 배포 15, 전송 1GB당 20, 연산 GB시간당 10, 요청 1만 회당 2 | 다음 달까지 사이트 정지. 추가 청구 없음 |

**예상 사용량(추정)**: 30초 장면을 2명이 한 판 하면 결과 영상이 3.5~4MB(실측)이고, 녹음을 서로 듣고 영상을 보고 저장하는 것까지 합쳐 Supabase 전송이 약 20MB입니다. 따라서 **월 250판 안팎에서 Supabase 전송량이 먼저 찹니다**. Netlify는 배포 횟수가 큰 변수입니다(배포 20번이면 300 크레딧 소진).

더 필요하면 Supabase Pro(월 $25부터, 전송 250GB 포함)가 첫 단계입니다. 현재는 유료 서비스를 전혀 쓰지 않습니다.

## 합성 서버를 따로 두기

Netlify 함수가 느리거나 한도에 걸리면 Docker가 되는 아무 서버에서나 실행합니다.

```bash
docker build -t kdub-worker -f worker/Dockerfile .
docker run -d -p 8787:8787 -e API_URL=https://<ref>.supabase.co/functions/v1/api kdub-worker
```

HTTPS 프록시 뒤에 두고 `private.config`의 `worker_url`을 `https://<서버>/render`로 바꾸면 끝입니다. 서버가 아예 없어도 방의 "내 기기에서 만들기"로 영상을 만들 수 있습니다.

## 문제가 생겼을 때

| 증상 | 확인할 것 |
|---|---|
| 접속은 되는데 방이 안 만들어짐 | Supabase 프로젝트가 정지됐는지 → 대시보드에서 Restore |
| `WORKER_UNREACHABLE` | `worker_url` 값, Netlify 크레딧 소진 여부 |
| `TIMEOUT` | Netlify 함수 `render-worker` 로그 |
| `DOWNLOAD_FAILED` | `site_url`, `public_url` 값 |

백업: Supabase Free에는 자동 백업이 없습니다. 커뮤니티 팩이 쌓이면 `supabase db dump`와 `packs` 버킷을 주기적으로 내려받으세요.
