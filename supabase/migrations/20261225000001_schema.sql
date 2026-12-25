-- K-DUB PARTY 1.0 — 테이블, 인덱스, RLS, 저장소 접근 제어
create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ───────────── 비공개 설정 / 속도 제한 ─────────────
create table private.config (key text primary key, value text not null);
create table private.rate_events (
  bucket text not null, subject text not null, at timestamptz not null default now()
);
create index rate_events_idx on private.rate_events (bucket, subject, at desc);

-- ───────────── 사용자 (users = auth.users) ─────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 12),
  avatar text not null default 'fox' check (avatar ~ '^[a-z0-9_-]{1,24}$'),
  bio text not null default '' check (char_length(bio) <= 160),
  role text not null default 'user' check (role in ('user','moderator','admin')),
  banned_until timestamptz,
  created_at timestamptz not null default now()
);
create table public.consents (
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('terms','recording')),
  version text not null,
  agreed_at timestamptz not null default now(),
  primary key (user_id, kind, version)
);
create table public.user_blocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id), check (user_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

-- ───────────── 더빙 팩 ─────────────
create table public.clips (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  owner_id uuid references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  description text not null default '' check (char_length(description) <= 600),
  category text not null check (category in ('game_pv','game_teaser','animation','movie','drama','comedy','meme','action','fantasy','sf')),
  language text not null default 'ko' check (language in ('ko','en','ja','zh','etc')),
  tags text[] not null default '{}',
  game_title text check (char_length(game_title) <= 60),
  -- 권리 정보: 제3자 영상은 license_type 과 rights_note 없이 공개할 수 없다.
  license_type text not null default 'own' check (license_type in ('own','permission','cc0','cc_by','public_domain')),
  rights_holder text not null default '' check (char_length(rights_holder) <= 120),
  rights_note text not null default '' check (char_length(rights_note) <= 500),
  source_url text not null default '' check (source_url = '' or source_url ~ '^https?://'),
  video_path text not null default '',   -- 'site:clips/x.mp4'(내장) 또는 packs 버킷 경로
  poster_path text not null default '',
  bgm_path text not null default '',
  audio_mode text not null default 'mute_dialogue' check (audio_mode in ('keep','mute_dialogue','mute_all')),
  duration_ms integer not null default 0 check (duration_ms between 0 and 180000),
  media_verified boolean not null default false,
  visibility text not null default 'private' check (visibility in ('private','unlisted','public')),
  status text not null default 'draft' check (status in ('draft','pending','approved','rejected','hidden')),
  review_note text not null default '',
  play_count integer not null default 0,
  like_count integer not null default 0,
  favorite_count integer not null default 0,
  character_count integer not null default 0,
  search_text text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clips_public_new_idx on public.clips (published_at desc) where visibility='public' and status='approved';
create index clips_public_play_idx on public.clips (play_count desc) where visibility='public' and status='approved';
create index clips_public_like_idx on public.clips (like_count desc) where visibility='public' and status='approved';
create index clips_category_idx on public.clips (category);
create index clips_owner_idx on public.clips (owner_id);
create index clips_status_idx on public.clips (status) where status='pending';
create index clips_search_idx on public.clips using gin (search_text extensions.gin_trgm_ops);
create index clips_tags_idx on public.clips using gin (tags);

create table public.clip_characters (
  id uuid primary key default gen_random_uuid(),
  clip_id uuid not null references public.clips(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  description text not null default '' check (char_length(description) <= 200),
  color text not null default '#8b5cf6' check (color ~ '^#[0-9a-fA-F]{6}$'),
  image_path text not null default '',
  sort integer not null default 0
);
create index clip_characters_clip_idx on public.clip_characters (clip_id, sort);

create table public.dialogue_segments (
  id uuid primary key default gen_random_uuid(),
  clip_id uuid not null references public.clips(id) on delete cascade,
  character_id uuid not null references public.clip_characters(id) on delete cascade,
  start_ms integer not null check (start_ms >= 0),
  end_ms integer not null,
  text text not null check (char_length(text) between 1 and 200),
  direction text not null default '' check (char_length(direction) <= 60),
  sort integer not null default 0,
  check (end_ms - start_ms between 300 and 30000)
);
create index dialogue_segments_clip_idx on public.dialogue_segments (clip_id, start_ms);
create index dialogue_segments_char_idx on public.dialogue_segments (character_id);

-- 허가를 확인하지 못한 공식 PV: 영상은 호스팅하지 않고 메타데이터와 공식 링크만 둔다.
create table public.official_titles (
  id uuid primary key default gen_random_uuid(),
  game_title text not null, title text not null, rights_holder text not null,
  category text not null default 'game_pv',
  official_url text not null check (official_url ~ '^https://'),
  tags text[] not null default '{}',
  license_status text not null default 'not_licensed' check (license_status in ('not_licensed','requested','licensed')),
  search_text text not null default '',
  created_at timestamptz not null default now(),
  unique (game_title, title)
);

create table public.clip_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  clip_id uuid not null references public.clips(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, clip_id)
);
create index clip_likes_clip_idx on public.clip_likes (clip_id);
create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  clip_id uuid not null references public.clips(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, clip_id)
);
create index favorites_clip_idx on public.favorites (clip_id);

-- ───────────── 방 ─────────────
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[2-9A-HJ-NP-Z]{6}$'),
  code_expires_at timestamptz not null default now() + interval '6 hours',
  host_id uuid not null references public.profiles(id) on delete cascade,
  clip_id uuid references public.clips(id) on delete set null,
  session_id uuid,
  status text not null default 'lobby' check (status in ('lobby','recording','rendering','finished','closed')),
  is_private boolean not null default true,
  max_players integer not null default 8 check (max_players between 1 and 8),
  subtitles boolean not null default true,
  watch_at timestamptz,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rooms_host_idx on public.rooms (host_id);
create index rooms_clip_idx on public.rooms (clip_id);
create index rooms_open_idx on public.rooms (created_at desc) where status='lobby' and not is_private;
create index rooms_updated_idx on public.rooms (updated_at);

create table public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  is_ready boolean not null default false,
  mic_ok boolean not null default false,
  is_done boolean not null default false,
  is_online boolean not null default true,
  state text not null default 'active' check (state in ('active','left','kicked')),
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index room_members_user_idx on public.room_members (user_id);

create table public.dubbing_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  clip_id uuid not null references public.clips(id) on delete cascade,
  status text not null default 'recording' check (status in ('recording','rendering','done','failed','cancelled')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index dubbing_sessions_room_idx on public.dubbing_sessions (room_id, created_at desc);
create index dubbing_sessions_clip_idx on public.dubbing_sessions (clip_id);
alter table public.rooms add constraint rooms_session_fk foreign key (session_id) references public.dubbing_sessions(id) on delete set null;
create index rooms_session_idx on public.rooms (session_id);

-- 캐릭터 1개 = 담당자 1명 (기본키가 중복 선택을 막는다). 한 사람이 여러 캐릭터를 맡는 것은 허용.
create table public.room_casts (
  room_id uuid not null references public.rooms(id) on delete cascade,
  character_id uuid not null references public.clip_characters(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (room_id, character_id)
);
create index room_casts_char_idx on public.room_casts (character_id);
create index room_casts_user_idx on public.room_casts (user_id);

create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.dubbing_sessions(id) on delete cascade,
  segment_id uuid not null references public.dialogue_segments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  mime text not null,
  bytes integer not null check (bytes between 45 and 10485760),
  duration_ms integer not null check (duration_ms between 100 and 40000),
  lead_ms integer not null default 0 check (lead_ms between 0 and 3000),    -- 파일 시작이 대사 시작보다 앞선 정도
  offset_ms integer not null default 0 check (offset_ms between -2000 and 2000), -- 사용자가 조정한 지연 보정
  gain real not null default 1 check (gain between 0 and 4),
  effect text not null default 'none' check (effect in ('none','radio','echo','cave')),
  attempt integer not null default 1,
  created_at timestamptz not null default now(),
  unique (session_id, segment_id)
);
create index recordings_user_idx on public.recordings (user_id);
create index recordings_segment_idx on public.recordings (segment_id);

create table public.render_jobs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.dubbing_sessions(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','running','done','failed')),
  subtitles boolean not null default true,
  attempt integer not null default 1,
  error_code text, error_message text,
  output_path text,
  created_at timestamptz not null default now(),
  started_at timestamptz, finished_at timestamptz
);
create index render_jobs_session_idx on public.render_jobs (session_id, created_at desc);
create index render_jobs_room_idx on public.render_jobs (room_id);
create unique index render_jobs_active_idx on public.render_jobs (session_id) where status in ('queued','running');
create table private.render_tokens (job_id uuid primary key references public.render_jobs(id) on delete cascade, token_hash text not null);

create table public.completed_videos (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.dubbing_sessions(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  clip_id uuid not null references public.clips(id) on delete cascade,
  job_id uuid not null unique references public.render_jobs(id) on delete cascade,
  storage_path text not null,
  bytes bigint not null default 0,
  duration_ms integer not null default 0,
  subtitles boolean not null default true,
  voice_ids uuid[] not null default '{}',   -- 목소리가 들어간 참가자 (공유 동의 판정 기준)
  cast_list jsonb not null default '[]',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index completed_videos_session_idx on public.completed_videos (session_id, created_at desc);
create index completed_videos_room_idx on public.completed_videos (room_id);
create index completed_videos_clip_idx on public.completed_videos (clip_id);
create index completed_videos_expires_idx on public.completed_videos (expires_at);

-- 외부 공유: 목소리가 들어간 참가자 전원이 동의해야 링크가 열린다.
create table public.share_consents (
  video_id uuid not null references public.completed_videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  agreed_at timestamptz not null default now(), primary key (video_id, user_id)
);
create index share_consents_user_idx on public.share_consents (user_id);

-- ───────────── 신고 / 검수 ─────────────
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  kind text not null default 'report' check (kind in ('report','takedown')),
  target_type text not null check (target_type in ('clip','user','video')),
  target_id uuid not null,
  reason text not null check (reason in ('copyright','sexual','violence','hate','harassment','privacy','minor_safety','spam','other')),
  detail text not null default '' check (char_length(detail) <= 1000),
  contact text not null default '' check (char_length(contact) <= 120),
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  created_at timestamptz not null default now(), resolved_at timestamptz
);
create index reports_open_idx on public.reports (created_at) where status='open';
create index reports_reporter_idx on public.reports (reporter_id);
create index reports_target_idx on public.reports (target_type, target_id);
create table public.moderation_logs (
  id bigint generated always as identity primary key,
  moderator_id uuid references public.profiles(id) on delete set null,
  action text not null, target_type text not null, target_id uuid,
  note text not null default '', created_at timestamptz not null default now()
);
create index moderation_logs_at_idx on public.moderation_logs (created_at desc);
create index moderation_logs_mod_idx on public.moderation_logs (moderator_id);

-- ───────────── 권한 판정 함수 (RLS 재귀 방지용 security definer) ─────────────
create or replace function private.is_mod() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.profiles where id=(select auth.uid()) and role in ('moderator','admin')) $$;
create or replace function private.is_member(p_room uuid) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.room_members where room_id=p_room and user_id=(select auth.uid()) and state='active') $$;
create or replace function private.is_session_member(p_session uuid) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.dubbing_sessions s join public.room_members m on m.room_id=s.room_id
   where s.id=p_session and m.user_id=(select auth.uid()) and m.state='active') $$;
create or replace function private.can_view_clip(p_clip uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.clips c where c.id=p_clip and (
    c.owner_id=(select auth.uid())
    or (c.visibility='public' and c.status='approved')
    or (c.visibility='unlisted' and c.status not in ('hidden','rejected') and c.media_verified)
    or private.is_mod()
    or (c.status<>'hidden' and exists(select 1 from public.rooms r join public.room_members m on m.room_id=r.id
        where r.clip_id=c.id and m.user_id=(select auth.uid()) and m.state='active')))) $$;
create or replace function private.try_uuid(p text) returns uuid language plpgsql immutable set search_path='' as
$$ begin return p::uuid; exception when others then return null; end $$;
create or replace function private.storage_used(p_user uuid) returns bigint language sql stable security definer set search_path='' as
$$ select coalesce(sum((o.metadata->>'size')::bigint),0)::bigint from storage.objects o
   where (o.bucket_id='packs' and (storage.foldername(o.name))[1]=p_user::text)
      or (o.bucket_id='recordings' and (storage.foldername(o.name))[2]=p_user::text) $$;
grant usage on schema private to anon, authenticated, service_role;
revoke execute on all functions in schema private from public;
grant execute on function private.is_mod(), private.is_member(uuid), private.is_session_member(uuid),
  private.can_view_clip(uuid), private.try_uuid(text), private.storage_used(uuid) to anon, authenticated, service_role;

-- ───────────── RLS ─────────────
-- 원칙: 클라이언트에는 읽기만 허용한다. 모든 변경은 권한을 검사하는 RPC / Edge Function 으로만 한다.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname='public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop; end $$;

grant select (id,nickname,avatar,bio,created_at) on public.profiles to anon, authenticated;
grant select on public.clips, public.clip_characters, public.dialogue_segments, public.official_titles to anon, authenticated;
grant select on public.consents, public.user_blocks, public.clip_likes, public.favorites, public.rooms, public.room_members,
  public.dubbing_sessions, public.room_casts, public.recordings, public.render_jobs, public.completed_videos,
  public.share_consents, public.reports, public.moderation_logs to authenticated;
grant all on all tables in schema public to service_role;
grant all on all tables in schema private to service_role;

create policy profiles_read on public.profiles for select using (true);
create policy consents_own on public.consents for select to authenticated using (user_id=(select auth.uid()));
create policy blocks_own on public.user_blocks for select to authenticated using (user_id=(select auth.uid()));
create policy clips_read on public.clips for select using (
  (visibility='public' and status='approved') or private.can_view_clip(id));
create policy chars_read on public.clip_characters for select using (private.can_view_clip(clip_id));
create policy segs_read on public.dialogue_segments for select using (private.can_view_clip(clip_id));
create policy official_read on public.official_titles for select using (true);
create policy likes_own on public.clip_likes for select to authenticated using (user_id=(select auth.uid()));
create policy favorites_own on public.favorites for select to authenticated using (user_id=(select auth.uid()));
create policy rooms_read on public.rooms for select to authenticated using (private.is_member(id));
create policy members_read on public.room_members for select to authenticated using (private.is_member(room_id));
create policy sessions_read on public.dubbing_sessions for select to authenticated using (private.is_member(room_id));
create policy casts_read on public.room_casts for select to authenticated using (private.is_member(room_id));
create policy recordings_read on public.recordings for select to authenticated using (private.is_session_member(session_id));
create policy jobs_read on public.render_jobs for select to authenticated using (private.is_member(room_id));
create policy videos_read on public.completed_videos for select to authenticated using (private.is_member(room_id));
create policy share_read on public.share_consents for select to authenticated using (
  exists(select 1 from public.completed_videos v where v.id=video_id and private.is_member(v.room_id)));
create policy reports_read on public.reports for select to authenticated using (reporter_id=(select auth.uid()) or private.is_mod());
create policy modlogs_read on public.moderation_logs for select to authenticated using (private.is_mod());

-- ───────────── 저장소 ─────────────
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
 ('recordings','recordings',false,10485760, array['audio/wav','audio/webm','audio/mp4','audio/ogg']),
 ('results','results',false,52428800, array['video/mp4']),
 ('packs','packs',false,52428800, array['video/mp4','video/webm','video/quicktime','image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/wav'])
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;

-- recordings/{session}/{user}/{segment}-{nonce}.wav : 본인이 맡은 진행 중 세션에만 업로드
create policy rec_insert on storage.objects for insert to authenticated with check (
  bucket_id='recordings' and (storage.foldername(name))[2]=(select auth.uid())::text
  and exists(select 1 from public.dubbing_sessions s join public.room_casts rc on rc.room_id=s.room_id
     where s.id=private.try_uuid((storage.foldername(name))[1]) and s.status='recording' and rc.user_id=(select auth.uid()))
  and private.storage_used((select auth.uid())) < 209715200);
create policy rec_read on storage.objects for select to authenticated using (
  bucket_id='recordings' and private.is_session_member(private.try_uuid((storage.foldername(name))[1])));
create policy res_read on storage.objects for select to authenticated using (
  bucket_id='results' and private.is_session_member(private.try_uuid((storage.foldername(name))[1])));
-- packs/{user}/{clip}/file
create policy packs_insert on storage.objects for insert to authenticated with check (
  bucket_id='packs' and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.clips c where c.id=private.try_uuid((storage.foldername(name))[2]) and c.owner_id=(select auth.uid()))
  and private.storage_used((select auth.uid())) < 209715200);
create policy packs_read on storage.objects for select to anon, authenticated using (
  bucket_id='packs' and ((storage.foldername(name))[1]=(select auth.uid())::text
  or private.can_view_clip(private.try_uuid((storage.foldername(name))[2]))));

-- ───────────── Realtime: 방 참가자만 방 채널을 구독 ─────────────
create policy room_channel_read on realtime.messages for select to authenticated using (
  realtime.topic() like 'room:%' and private.is_member(private.try_uuid(substr(realtime.topic(),6))));
