-- K-DUB PARTY 1.0 — 서버 권한 게임 로직. 오류는 대문자 코드로 던지고 클라이언트가 한국어로 바꾼다.

create or replace function private.rate_ok(p_bucket text, p_subject text, p_max int, p_window interval)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_bucket||p_subject,0));
  delete from private.rate_events where bucket=p_bucket and subject=p_subject and at < now()-p_window;
  if (select count(*) from private.rate_events where bucket=p_bucket and subject=p_subject) >= p_max then return false; end if;
  insert into private.rate_events(bucket,subject) values (p_bucket,p_subject);
  return true;
end $$;

create or replace function private.require_user() returns uuid language plpgsql stable security definer set search_path='' as $$
declare u uuid := auth.uid(); b timestamptz;
begin
  if u is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select banned_until into b from public.profiles where id=u;
  if not found then raise exception 'PROFILE_REQUIRED'; end if;
  if b > now() then raise exception 'BANNED'; end if;
  return u;
end $$;

-- 방 변경 알림: 버전을 올리고, 참가자 전용 채널로 "다시 읽으라"는 신호만 보낸다.
create or replace function private.touch(p_room uuid) returns void language plpgsql security definer set search_path='' as $$
declare v bigint;
begin
  update public.rooms set version=version+1, updated_at=now() where id=p_room returning version into v;
  perform realtime.send(jsonb_build_object('version',v), 'room_changed', 'room:'||p_room::text, true);
end $$;

-- 잠금 순서 규칙: 방 상태를 바꾸는 모든 함수는 rooms 행을 가장 먼저 잠근다(동시 저장 시 교착 방지).
create or replace function private.lock_session_room(p_session uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform 1 from public.rooms where id=(select room_id from public.dubbing_sessions where id=p_session) for update; end $$;

create or replace function private.lock_room(p_room uuid, p_host_only boolean) returns public.rooms
language plpgsql security definer set search_path='' as $$
declare r public.rooms; u uuid := private.require_user();
begin
  select * into r from public.rooms where id=p_room for update;
  if not found or r.status='closed' then raise exception 'ROOM_NOT_FOUND'; end if;
  if not exists(select 1 from public.room_members where room_id=p_room and user_id=u and state='active') then raise exception 'NOT_MEMBER'; end if;
  if p_host_only and r.host_id<>u then raise exception 'HOST_ONLY'; end if;
  return r;
end $$;

create or replace function private.new_code() returns text language plpgsql volatile security definer set search_path='' as $$
declare a text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; c text; b bytea;
begin
  loop
    b := extensions.gen_random_bytes(6); c := '';
    for i in 0..5 loop c := c || substr(a, (get_byte(b,i) % 32)+1, 1); end loop;
    exit when not exists(select 1 from public.rooms where code=c);
  end loop;
  return c;
end $$;

create or replace function private.normalize(p text) returns text language sql immutable set search_path='' as
$$ select lower(regexp_replace(coalesce(p,''), '[\s:·\-_,.!?''"]+', '', 'g')) $$;
create or replace function private.clip_search() returns trigger language plpgsql set search_path='' as $$
begin
  new.search_text := private.normalize(new.title||new.description||coalesce(new.game_title,'')||array_to_string(new.tags,'')||new.rights_holder);
  new.updated_at := now(); return new;
end $$;
create trigger clips_search_trg before insert or update of title,description,game_title,tags,rights_holder on public.clips
  for each row execute function private.clip_search();
create or replace function private.official_search() returns trigger language plpgsql set search_path='' as $$
begin new.search_text := private.normalize(new.title||new.game_title||array_to_string(new.tags,'')||new.rights_holder); return new; end $$;
create trigger official_search_trg before insert or update on public.official_titles for each row execute function private.official_search();

-- ───────────── 프로필 ─────────────
create or replace function public.save_profile(p_nickname text, p_avatar text, p_bio text default null) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); n text := btrim(regexp_replace(coalesce(p_nickname,''),'[[:cntrl:]]','','g'));
begin
  if u is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if char_length(n) not between 1 and 12 then raise exception 'BAD_NICKNAME'; end if;
  insert into public.profiles(id,nickname,avatar,bio) values (u,n,p_avatar,coalesce(p_bio,''))
  on conflict (id) do update set nickname=excluded.nickname, avatar=excluded.avatar, bio=coalesce(p_bio, public.profiles.bio);
end $$;
create or replace function public.agree(p_kind text, p_version text) returns void language plpgsql security definer set search_path='' as $$
begin insert into public.consents(user_id,kind,version) values (private.require_user(),p_kind,p_version) on conflict do nothing; end $$;
create or replace function public.my_status() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('role',p.role,'bannedUntil',p.banned_until,'storageUsed',private.storage_used(p.id),'storageLimit',209715200,
    'consents',(select coalesce(jsonb_agg(kind||':'||version),'[]') from public.consents where user_id=p.id))
  from public.profiles p where p.id=(select auth.uid()) $$;
create or replace function public.set_block(p_user uuid, p_blocked boolean) returns void language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user();
begin
  if p_blocked then insert into public.user_blocks(user_id,blocked_id) values (u,p_user) on conflict do nothing;
  else delete from public.user_blocks where user_id=u and blocked_id=p_user; end if;
end $$;

-- ───────────── 방 ─────────────
create or replace function private.clip_playable(p_clip uuid) returns boolean language sql stable security definer set search_path='' as $$
  select private.can_view_clip(p_clip) and exists(select 1 from public.clips c where c.id=p_clip and c.media_verified and c.duration_ms>0)
     and exists(select 1 from public.dialogue_segments where clip_id=p_clip) $$;

create or replace function public.create_room(p_clip uuid default null, p_private boolean default true, p_max int default 8) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); r uuid;
begin
  if not private.rate_ok('create_room',u::text,20,'1 hour') then raise exception 'RATE_LIMITED'; end if;
  if p_clip is not null and not private.clip_playable(p_clip) then raise exception 'CLIP_UNAVAILABLE'; end if;
  insert into public.rooms(code,host_id,clip_id,is_private,max_players) values (private.new_code(),u,p_clip,p_private,least(greatest(p_max,1),8)) returning id into r;
  insert into public.room_members(room_id,user_id) values (r,u);
  return r;
end $$;

-- 코드 대입 공격을 셀 수 있도록 실패도 예외가 아니라 값으로 돌려준다(예외는 카운터를 되돌림).
create or replace function public.join_room(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); r public.rooms; m public.room_members; c text := upper(btrim(coalesce(p_code,'')));
begin
  if not private.rate_ok('join_room',u::text,20,'1 minute') then return jsonb_build_object('error','RATE_LIMITED'); end if;
  select * into r from public.rooms where code=c for update;
  if not found or r.status='closed' then return jsonb_build_object('error','ROOM_NOT_FOUND'); end if;
  select * into m from public.room_members where room_id=r.id and user_id=u;
  if m.state='kicked' then return jsonb_build_object('error','KICKED'); end if;
  if m.user_id is null then
    if r.code_expires_at < now() then return jsonb_build_object('error','CODE_EXPIRED'); end if;
    if r.status<>'lobby' then return jsonb_build_object('error','ALREADY_STARTED'); end if;
    if exists(select 1 from public.user_blocks where user_id=r.host_id and blocked_id=u) then return jsonb_build_object('error','ROOM_NOT_FOUND'); end if;
  end if;
  if m.state is distinct from 'active' and (select count(*) from public.room_members where room_id=r.id and state='active')>=r.max_players then
    return jsonb_build_object('error','ROOM_FULL'); end if;
  insert into public.room_members(room_id,user_id) values (r.id,u)
    on conflict (room_id,user_id) do update set state='active', is_online=true, last_seen_at=now();
  perform private.touch(r.id);
  return jsonb_build_object('room_id',r.id);
end $$;

create or replace function private.pick_host(p_room uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare n uuid;
begin
  if exists(select 1 from public.rooms r join public.room_members m on m.room_id=r.id and m.user_id=r.host_id
            where r.id=p_room and m.state='active' and m.is_online) then return false; end if;
  select user_id into n from public.room_members where room_id=p_room and state='active' and is_online order by joined_at limit 1;
  if n is null then return false; end if;
  update public.rooms set host_id=n where id=p_room;
  return true;
end $$;

create or replace function public.heartbeat(p_room uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); was boolean; changed boolean := false; v bigint;
begin
  perform 1 from public.rooms where id=p_room and private.is_member(p_room) for update;
  select is_online into was from public.room_members where room_id=p_room and user_id=u and state='active';
  if not found then return jsonb_build_object('error','NOT_MEMBER','now',(extract(epoch from clock_timestamp())*1000)::bigint); end if;
  update public.room_members set last_seen_at=now(), is_online=true where room_id=p_room and user_id=u;
  if not was then changed := true; end if;
  update public.room_members set is_online=false where room_id=p_room and is_online and last_seen_at < now()-interval '40 seconds';
  if found then changed := true; end if;
  if private.pick_host(p_room) then changed := true; end if;
  if changed then perform private.touch(p_room); end if;
  select version into v from public.rooms where id=p_room;
  return jsonb_build_object('version',v,'now',(extract(epoch from clock_timestamp())*1000)::bigint);
end $$;

create or replace function public.leave_room(p_room uuid) returns void language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); r public.rooms;
begin
  select * into r from public.rooms where id=p_room for update;
  update public.room_members set state='left', is_online=false, is_ready=false where room_id=p_room and user_id=u and state='active';
  if not found then return; end if;
  if r.status='lobby' then delete from public.room_casts where room_id=p_room and user_id=u; end if;
  if not exists(select 1 from public.room_members where room_id=p_room and state='active') then
    if r.status in ('lobby') then update public.rooms set status='closed' where id=p_room; end if;
  else
    if r.host_id=u then
      update public.rooms set host_id=(select user_id from public.room_members where room_id=p_room and state='active' order by is_online desc, joined_at limit 1) where id=p_room;
    end if;
  end if;
  perform private.touch(p_room);
end $$;

create or replace function public.kick_member(p_room uuid, p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.rooms := private.lock_room(p_room,true);
begin
  if p_user=r.host_id then raise exception 'CANNOT_KICK_SELF'; end if;
  update public.room_members set state='kicked', is_online=false where room_id=p_room and user_id=p_user;
  if r.status='lobby' then delete from public.room_casts where room_id=p_room and user_id=p_user; end if;
  perform private.touch(p_room);
end $$;
create or replace function public.transfer_host(p_room uuid, p_user uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  perform private.lock_room(p_room,true);
  if not exists(select 1 from public.room_members where room_id=p_room and user_id=p_user and state='active') then raise exception 'NOT_MEMBER'; end if;
  update public.rooms set host_id=p_user where id=p_room; perform private.touch(p_room);
end $$;
create or replace function public.update_room(p_room uuid, p_private boolean default null, p_max int default null, p_subtitles boolean default null, p_renew_code boolean default false)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform private.lock_room(p_room,true);
  update public.rooms set is_private=coalesce(p_private,is_private),
    max_players=greatest(coalesce(least(greatest(p_max,1),8),max_players),(select count(*) from public.room_members where room_id=p_room and state='active')::int),
    subtitles=coalesce(p_subtitles,subtitles),
    code=case when p_renew_code then private.new_code() else code end,
    code_expires_at=case when p_renew_code then now()+interval '6 hours' else code_expires_at end
  where id=p_room;
  perform private.touch(p_room);
end $$;

create or replace function public.select_clip(p_room uuid, p_clip uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.rooms := private.lock_room(p_room,true);
begin
  if r.status<>'lobby' then raise exception 'WRONG_PHASE'; end if;
  if not private.clip_playable(p_clip) then raise exception 'CLIP_UNAVAILABLE'; end if;
  delete from public.room_casts where room_id=p_room;
  update public.room_members set is_ready=false where room_id=p_room;
  update public.rooms set clip_id=p_clip where id=p_room;
  perform private.touch(p_room);
end $$;

-- 캐릭터 선택: 본인 선택은 비어 있을 때만. 방장은 배정/회수 가능.
-- 녹음 중에는 이탈·오프라인 참가자의 역할만 방장이 다시 배정할 수 있다.
create or replace function public.assign_character(p_room uuid, p_character uuid, p_user uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r public.rooms := private.lock_room(p_room,false); u uuid := auth.uid(); cur uuid; cm public.room_members;
begin
  if not exists(select 1 from public.clip_characters where id=p_character and clip_id=r.clip_id) then raise exception 'BAD_CHARACTER'; end if;
  if p_user is not null and not exists(select 1 from public.room_members where room_id=p_room and user_id=p_user and state='active') then raise exception 'NOT_MEMBER'; end if;
  select user_id into cur from public.room_casts where room_id=p_room and character_id=p_character;
  if r.status='lobby' then
    if u<>r.host_id then
      if p_user is not null and p_user<>u then raise exception 'HOST_ONLY'; end if;
      if cur is not null and cur<>u then raise exception 'CHARACTER_TAKEN'; end if;
    end if;
    -- 방장이라도 "내가 하기"로 남의 역할을 실수로 가로채지 않도록, 넘기려면 먼저 비워야 한다.
    if cur is not null and p_user is not null and cur<>p_user then raise exception 'CHARACTER_TAKEN'; end if;
    update public.room_members set is_ready=false where room_id=p_room and user_id in (cur,p_user);
  elsif r.status='recording' then
    if u<>r.host_id then raise exception 'HOST_ONLY'; end if;
    if p_user is null then raise exception 'WRONG_PHASE'; end if;
    select * into cm from public.room_members where room_id=p_room and user_id=cur;
    if cur is not null and cur<>u and cm.state='active' and cm.is_online then raise exception 'CHARACTER_TAKEN'; end if;
    update public.room_members set is_done=false where room_id=p_room and user_id=p_user;
  else raise exception 'WRONG_PHASE'; end if;
  if p_user is null then delete from public.room_casts where room_id=p_room and character_id=p_character;
  else insert into public.room_casts(room_id,character_id,user_id) values (p_room,p_character,p_user)
    on conflict (room_id,character_id) do update set user_id=excluded.user_id; end if;
  perform private.touch(p_room);
end $$;

create or replace function public.set_member_state(p_room uuid, p_ready boolean default null, p_mic boolean default null) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.lock_room(p_room,false);
  update public.room_members set is_ready=coalesce(p_ready,is_ready), mic_ok=coalesce(p_mic,mic_ok) where room_id=p_room and user_id=auth.uid();
  perform private.touch(p_room);
end $$;

create or replace function public.start_session(p_room uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.rooms := private.lock_room(p_room,true); s uuid;
begin
  if r.status<>'lobby' then raise exception 'WRONG_PHASE'; end if;
  if r.clip_id is null or not private.clip_playable(r.clip_id) then raise exception 'CLIP_UNAVAILABLE'; end if;
  if exists(select 1 from public.clip_characters c where c.clip_id=r.clip_id
     and exists(select 1 from public.dialogue_segments d where d.character_id=c.id)
     and not exists(select 1 from public.room_casts rc where rc.room_id=p_room and rc.character_id=c.id)) then raise exception 'CAST_INCOMPLETE'; end if;
  if exists(select 1 from public.room_members m where m.room_id=p_room and m.state='active' and m.user_id<>r.host_id and not m.is_ready
     and exists(select 1 from public.room_casts rc where rc.room_id=p_room and rc.user_id=m.user_id)) then raise exception 'NOT_ALL_READY'; end if;
  insert into public.dubbing_sessions(room_id,clip_id) values (p_room,r.clip_id) returning id into s;
  update public.room_members set is_done=false where room_id=p_room;
  update public.rooms set status='recording', session_id=s, watch_at=null where id=p_room;
  update public.clips set play_count=play_count+1 where id=r.clip_id;
  perform private.touch(p_room);
  return s;
end $$;

create or replace function private.missing_count(p_room uuid, p_user uuid default null) returns int language sql stable security definer set search_path='' as $$
  select count(*)::int from public.rooms r join public.dialogue_segments d on d.clip_id=r.clip_id
    left join public.room_casts rc on rc.room_id=r.id and rc.character_id=d.character_id
  where r.id=p_room and (p_user is null or rc.user_id=p_user)
    and not exists(select 1 from public.recordings x where x.session_id=r.session_id and x.segment_id=d.id) $$;

create or replace function public.set_done(p_room uuid, p_done boolean) returns void language plpgsql security definer set search_path='' as $$
declare r public.rooms := private.lock_room(p_room,false);
begin
  if r.status<>'recording' then raise exception 'WRONG_PHASE'; end if;
  if p_done and private.missing_count(p_room,auth.uid())>0 then raise exception 'MISSING_RECORDINGS'; end if;
  update public.room_members set is_done=p_done where room_id=p_room and user_id=auth.uid();
  perform private.touch(p_room);
end $$;

create or replace function public.delete_recording(p_recording uuid) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); x public.recordings; rid uuid;
begin
  perform private.lock_session_room((select session_id from public.recordings where id=p_recording and user_id=u));
  delete from public.recordings where id=p_recording and user_id=u returning * into x;
  if not found then raise exception 'NOT_FOUND'; end if;
  select room_id into rid from public.dubbing_sessions where id=x.session_id;
  update public.room_members set is_done=false where room_id=rid and user_id=u;
  perform private.touch(rid); return x.storage_path;
end $$;
create or replace function public.tune_recording(p_recording uuid, p_offset int, p_gain real, p_effect text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); rid uuid;
begin
  perform private.lock_session_room((select session_id from public.recordings where id=p_recording and user_id=u));
  update public.recordings x set offset_ms=p_offset, gain=p_gain, effect=p_effect from public.dubbing_sessions s
   where x.id=p_recording and x.user_id=u and s.id=x.session_id and s.status in ('recording','done','failed') returning s.room_id into rid;
  if rid is null then raise exception 'NOT_FOUND'; end if;
  perform private.touch(rid);
end $$;

-- 결과를 본 뒤: 녹음을 유지한 채 다시 녹음 / 새 영상으로 대기실 복귀
create or replace function public.reopen_recording(p_room uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.rooms := private.lock_room(p_room,false);
begin
  if r.status not in ('finished','rendering') then raise exception 'WRONG_PHASE'; end if;
  if exists(select 1 from public.render_jobs where session_id=r.session_id and status in ('queued','running') and created_at>now()-interval '5 minutes') then raise exception 'RENDER_IN_PROGRESS'; end if;
  update public.dubbing_sessions set status='recording', completed_at=null where id=r.session_id;
  update public.room_members set is_done=false where room_id=p_room;
  update public.rooms set status='recording', watch_at=null where id=p_room;
  perform private.touch(p_room);
end $$;
create or replace function public.back_to_lobby(p_room uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.rooms := private.lock_room(p_room,true);
begin
  if r.status='lobby' then return; end if;
  update public.dubbing_sessions set status='cancelled' where id=r.session_id and status in ('recording','rendering');
  update public.render_jobs set status='failed', error_code='CANCELLED', finished_at=now() where session_id=r.session_id and status in ('queued','running');
  delete from public.room_casts where room_id=p_room;
  update public.room_members set is_ready=false, is_done=false where room_id=p_room;
  update public.rooms set status='lobby', session_id=null, watch_at=null, code_expires_at=greatest(code_expires_at, now()+interval '1 hour') where id=p_room;
  perform private.touch(p_room);
end $$;
create or replace function public.start_watch(p_room uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.rooms := private.lock_room(p_room,true);
begin
  if r.status<>'finished' then raise exception 'WRONG_PHASE'; end if;
  update public.rooms set watch_at=clock_timestamp()+interval '3 seconds' where id=p_room; perform private.touch(p_room);
end $$;

create or replace function public.get_clip(p_clip uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select case when private.can_view_clip(p_clip) then (select to_jsonb(c)-'search_text' || jsonb_build_object(
    'owner',(select jsonb_build_object('id',p.id,'nickname',p.nickname,'avatar',p.avatar) from public.profiles p where p.id=c.owner_id),
    'characters',(select coalesce(jsonb_agg(to_jsonb(k) order by k.sort,k.name),'[]') from public.clip_characters k where k.clip_id=c.id),
    'segments',(select coalesce(jsonb_agg(to_jsonb(d) order by d.start_ms,d.sort),'[]') from public.dialogue_segments d where d.clip_id=c.id),
    'liked',exists(select 1 from public.clip_likes l where l.clip_id=c.id and l.user_id=(select auth.uid())),
    'favorited',exists(select 1 from public.favorites f where f.clip_id=c.id and f.user_id=(select auth.uid())))
   from public.clips c where c.id=p_clip) end $$;

create or replace function public.get_room(p_room uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r public.rooms; j jsonb;
begin
  if not private.is_member(p_room) then raise exception 'NOT_MEMBER'; end if;
  select * into r from public.rooms where id=p_room;
  select to_jsonb(r) || jsonb_build_object(
    'now',(extract(epoch from clock_timestamp())*1000)::bigint,
    'members',(select coalesce(jsonb_agg(jsonb_build_object('user_id',m.user_id,'nickname',p.nickname,'avatar',p.avatar,'is_ready',m.is_ready,'mic_ok',m.mic_ok,
        'is_done',m.is_done,'is_online',m.is_online,'state',m.state) order by m.joined_at),'[]')
      from public.room_members m join public.profiles p on p.id=m.user_id where m.room_id=r.id
        and (m.state='active' or exists(select 1 from public.room_casts rc where rc.room_id=r.id and rc.user_id=m.user_id))),
    'casts',(select coalesce(jsonb_agg(jsonb_build_object('character_id',character_id,'user_id',user_id)),'[]') from public.room_casts where room_id=r.id),
    'clip',case when r.clip_id is null then null else public.get_clip(r.clip_id) end,
    'recordings',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.recordings x where x.session_id=r.session_id),
    'job',(select to_jsonb(q) from public.render_jobs q where q.session_id=r.session_id order by created_at desc limit 1),
    'video',(select to_jsonb(v)||jsonb_build_object(
        'consents',(select coalesce(jsonb_agg(user_id),'[]') from public.share_consents where video_id=v.id),
        'voices',to_jsonb(v.voice_ids))
      from public.completed_videos v where v.session_id=r.session_id order by created_at desc limit 1)) into j;
  return j;
end $$;

create or replace function public.my_rooms() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(x order by x->>'updated_at' desc),'[]') from (
    select jsonb_build_object('id',r.id,'code',r.code,'status',r.status,'updated_at',r.updated_at,'title',c.title,'poster_path',c.poster_path,
      'players',(select count(*) from public.room_members k where k.room_id=r.id and k.state='active')) x
    from public.room_members m join public.rooms r on r.id=m.room_id left join public.clips c on c.id=r.clip_id
    where m.user_id=(select auth.uid()) and m.state='active' and r.status<>'closed' and r.updated_at>now()-interval '7 days'
    order by r.updated_at desc limit 10) t $$;
create or replace function public.open_rooms() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(x),'[]') from (
    select jsonb_build_object('code',r.code,'host',p.nickname,'avatar',p.avatar,'title',c.title,'poster_path',c.poster_path,'max',r.max_players,
      'players',(select count(*) from public.room_members k where k.room_id=r.id and k.state='active')) x
    from public.rooms r join public.profiles p on p.id=r.host_id left join public.clips c on c.id=r.clip_id
    where r.status='lobby' and not r.is_private and r.code_expires_at>now() and r.updated_at>now()-interval '30 minutes'
      and exists(select 1 from public.room_members h where h.room_id=r.id and h.user_id=r.host_id and h.is_online and h.last_seen_at>now()-interval '2 minutes')
      and not exists(select 1 from public.user_blocks b where (b.user_id=(select auth.uid()) and b.blocked_id=r.host_id) or (b.user_id=r.host_id and b.blocked_id=(select auth.uid())))
    order by r.updated_at desc limit 20) t $$;

-- ───────────── 라이브러리 ─────────────
create or replace function public.search_clips(p_q text default '', p_category text default null, p_sort text default 'popular', p_korean boolean default false,
  p_game text default null, p_players int default null, p_owner uuid default null, p_favorites boolean default false, p_limit int default 24, p_offset int default 0)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(x),'[]') from (
    select jsonb_build_object('id',c.id,'title',c.title,'description',c.description,'category',c.category,'tags',c.tags,'game_title',c.game_title,'language',c.language,
      'poster_path',c.poster_path,'duration_ms',c.duration_ms,'play_count',c.play_count,'like_count',c.like_count,'favorite_count',c.favorite_count,
      'character_count',c.character_count,'owner_id',c.owner_id,'owner_name',p.nickname,'status',c.status,'visibility',c.visibility,'published_at',c.published_at) x
    from public.clips c left join public.profiles p on p.id=c.owner_id
    where (case when p_owner is not null and p_owner=(select auth.uid()) then c.owner_id=p_owner
                else c.visibility='public' and c.status='approved' and (p_owner is null or c.owner_id=p_owner) end)
      and (p_category is null or c.category=p_category) and (not p_korean or c.language='ko')
      and (p_game is null or c.game_title=p_game) and (p_players is null or c.character_count=p_players)
      and (not p_favorites or exists(select 1 from public.favorites f where f.clip_id=c.id and f.user_id=(select auth.uid())))
      and not exists(select 1 from public.user_blocks b where b.user_id=(select auth.uid()) and b.blocked_id=c.owner_id)
      and not exists(select 1 from unnest(regexp_split_to_array(btrim(coalesce(p_q,'')),'\s+')) w
        where private.normalize(w)<>'' and position(private.normalize(w) in c.search_text)=0)
    order by case when p_sort='popular' then c.play_count end desc nulls last, case when p_sort='likes' then c.like_count end desc nulls last,
      c.published_at desc nulls last, c.created_at desc, c.id
    limit least(greatest(p_limit,1),60) offset greatest(p_offset,0)) t $$;

create or replace function public.toggle_reaction(p_clip uuid, p_kind text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); was_on boolean;
begin
  if not private.can_view_clip(p_clip) then raise exception 'CLIP_UNAVAILABLE'; end if;
  perform 1 from public.clips where id=p_clip for update;
  if p_kind='like' then
    delete from public.clip_likes where user_id=u and clip_id=p_clip; was_on := found;
    if not was_on then insert into public.clip_likes(user_id,clip_id) values (u,p_clip); end if;
    update public.clips set like_count=(select count(*) from public.clip_likes where clip_id=p_clip) where id=p_clip;
  elsif p_kind='favorite' then
    delete from public.favorites where user_id=u and clip_id=p_clip; was_on := found;
    if not was_on then insert into public.favorites(user_id,clip_id) values (u,p_clip); end if;
    update public.clips set favorite_count=(select count(*) from public.favorites where clip_id=p_clip) where id=p_clip;
  else raise exception 'BAD_REQUEST'; end if;
  return not was_on;
end $$;

-- ───────────── 팩 제작기 ─────────────
create or replace function private.own_path(p_path text, p_user uuid, p_clip uuid) returns text language plpgsql stable set search_path='' as $$
begin
  if coalesce(p_path,'')='' then return ''; end if;
  if p_path !~ ('^'||p_user||'/'||p_clip||'/[A-Za-z0-9._-]{1,80}$') then raise exception 'BAD_PATH'; end if;
  return p_path;
end $$;

create or replace function public.save_pack(p jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); cid uuid := private.try_uuid(p->>'id'); c public.clips; k jsonb; s jsonb; kid uuid; sid uuid;
  chars uuid[] := '{}'; segs uuid[] := '{}'; keymap jsonb := '{}'; i int := 0; newvid text; imgs text; dur int := coalesce((p->>'duration_ms')::int,0);
begin
  if octet_length(p::text) > 200000 then raise exception 'TOO_LARGE'; end if;
  if cid is null then
    if not private.rate_ok('new_pack',u::text,20,'1 day') then raise exception 'RATE_LIMITED'; end if;
    insert into public.clips(owner_id,title,category) values (u,coalesce(nullif(btrim(p->>'title'),''),'새 더빙 팩'),coalesce(p->>'category','comedy')) returning * into c;
    cid := c.id;
  else
    select * into c from public.clips where id=cid and owner_id=u for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if c.status='hidden' then raise exception 'CLIP_HIDDEN'; end if;
    if exists(select 1 from public.rooms where clip_id=cid and status in ('recording','rendering') and updated_at>now()-interval '1 hour') then raise exception 'CLIP_IN_USE'; end if;
  end if;
  if jsonb_array_length(coalesce(p->'characters','[]'))>12 or jsonb_array_length(coalesce(p->'segments','[]'))>80 then raise exception 'TOO_LARGE'; end if;
  select string_agg(image_path,'|' order by image_path) into imgs from public.clip_characters where clip_id=cid and image_path<>'';
  newvid := private.own_path(p->>'video_path',u,cid);
  update public.clips set title=coalesce(nullif(btrim(p->>'title'),''),title), description=coalesce(p->>'description',''), category=coalesce(p->>'category',category),
    language=coalesce(p->>'language','ko'), game_title=nullif(btrim(coalesce(p->>'game_title','')),''),
    tags=(select coalesce(array_agg(t),'{}') from (select distinct left(btrim(replace(x,'#','')),20) t from jsonb_array_elements_text(coalesce(p->'tags','[]')) x where btrim(x)<>'' limit 12) q),
    license_type=coalesce(p->>'license_type','own'), rights_holder=coalesce(p->>'rights_holder',''), rights_note=coalesce(p->>'rights_note',''), source_url=coalesce(p->>'source_url',''),
    media_verified=media_verified and video_path=newvid and bgm_path=private.own_path(p->>'bgm_path',u,cid) and poster_path=private.own_path(p->>'poster_path',u,cid),
    video_path=newvid, poster_path=private.own_path(p->>'poster_path',u,cid), bgm_path=private.own_path(p->>'bgm_path',u,cid),
    audio_mode=coalesce(p->>'audio_mode','mute_dialogue'), duration_ms=dur,
    -- 승인된 공개 팩을 고치면 다시 검수를 받는다.
    status=case when visibility='public' then 'pending' when status='rejected' then 'draft' else status end
  where id=cid;
  for k in select * from jsonb_array_elements(coalesce(p->'characters','[]')) loop
    kid := private.try_uuid(k->>'id');
    if kid is not null and not exists(select 1 from public.clip_characters where id=kid and clip_id=cid) then kid := null; end if;
    if kid is null then
      insert into public.clip_characters(clip_id,name,description,color,image_path,sort) values (cid,btrim(k->>'name'),coalesce(k->>'description',''),coalesce(k->>'color','#8b5cf6'),private.own_path(k->>'image_path',u,cid),i) returning id into kid;
    else
      update public.clip_characters set name=btrim(k->>'name'),description=coalesce(k->>'description',''),color=coalesce(k->>'color','#8b5cf6'),image_path=private.own_path(k->>'image_path',u,cid),sort=i where id=kid;
    end if;
    chars := chars||kid; keymap := keymap||jsonb_build_object(k->>'key',kid); i := i+1;
  end loop;
  i := 0;
  for s in select * from jsonb_array_elements(coalesce(p->'segments','[]')) loop
    kid := private.try_uuid(keymap->>(s->>'character_key')); sid := private.try_uuid(s->>'id');
    if kid is null then raise exception 'BAD_CHARACTER'; end if;
    if dur>0 and (s->>'end_ms')::int > dur then raise exception 'SEGMENT_OUT_OF_RANGE'; end if;
    if sid is not null and exists(select 1 from public.dialogue_segments where id=sid and clip_id=cid) then
      update public.dialogue_segments set character_id=kid,start_ms=(s->>'start_ms')::int,end_ms=(s->>'end_ms')::int,text=btrim(s->>'text'),direction=coalesce(s->>'direction',''),sort=i where id=sid;
    else
      insert into public.dialogue_segments(clip_id,character_id,start_ms,end_ms,text,direction,sort) values (cid,kid,(s->>'start_ms')::int,(s->>'end_ms')::int,btrim(s->>'text'),coalesce(s->>'direction',''),i) returning id into sid;
    end if;
    segs := segs||sid; i := i+1;
  end loop;
  delete from public.dialogue_segments where clip_id=cid and id<>all(segs);
  delete from public.clip_characters where clip_id=cid and id<>all(chars);
  update public.clips set character_count=(select count(distinct character_id) from public.dialogue_segments where clip_id=cid),
    media_verified=media_verified and imgs is not distinct from (select string_agg(image_path,'|' order by image_path) from public.clip_characters where clip_id=cid and image_path<>'') where id=cid;
  return cid;
end $$;

create or replace function public.publish_pack(p_clip uuid, p_visibility text, p_rights_confirmed boolean) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); c public.clips; st text;
begin
  select * into c from public.clips where id=p_clip and owner_id=u for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if c.status='hidden' then raise exception 'CLIP_HIDDEN'; end if;
  if p_visibility not in ('private','unlisted','public') then raise exception 'BAD_REQUEST'; end if;
  if p_visibility<>'private' then
    if not c.media_verified then raise exception 'MEDIA_NOT_VERIFIED'; end if;
    if not exists(select 1 from public.dialogue_segments where clip_id=p_clip) then raise exception 'NO_SEGMENTS'; end if;
    if not coalesce(p_rights_confirmed,false) or (c.license_type<>'own' and (btrim(c.rights_note)='' or btrim(c.rights_holder)='')) then raise exception 'RIGHTS_REQUIRED'; end if;
    if p_visibility='public' and not private.rate_ok('publish',u::text,10,'1 day') then raise exception 'RATE_LIMITED'; end if;
  end if;
  st := case p_visibility when 'public' then 'pending' else 'draft' end;
  update public.clips set visibility=p_visibility, status=st, review_note='' where id=p_clip;
  return st;
end $$;

-- ───────────── 신고 / 운영 ─────────────
create or replace function public.submit_report(p_kind text, p_target_type text, p_target uuid, p_reason text, p_detail text default '', p_contact text default '') returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); r uuid; n int;
begin
  if not private.rate_ok('report',u::text,20,'1 day') then raise exception 'RATE_LIMITED'; end if;
  if p_kind='takedown' and (btrim(coalesce(p_contact,''))='' or btrim(coalesce(p_detail,''))='') then raise exception 'CONTACT_REQUIRED'; end if;
  insert into public.reports(reporter_id,kind,target_type,target_id,reason,detail,contact) values (u,p_kind,p_target_type,p_target,p_reason,coalesce(p_detail,''),coalesce(p_contact,'')) returning id into r;
  -- 서로 다른 3명이 신고한 커뮤니티 팩은 검수 전까지 자동으로 공개 목록에서 내린다.
  if p_target_type='clip' then
    select count(distinct reporter_id) into n from public.reports where target_type='clip' and target_id=p_target and status='open';
    if n>=3 then
      update public.clips set status='pending', review_note='신고 누적으로 재검수 중' where id=p_target and status='approved' and owner_id is not null;
      if found then insert into public.moderation_logs(action,target_type,target_id,note) values ('auto_hold','clip',p_target,'신고 '||n||'건'); end if;
    end if;
  end if;
  return r;
end $$;

create or replace function private.require_mod(p_admin boolean default false) returns uuid language plpgsql stable security definer set search_path='' as $$
declare u uuid := private.require_user();
begin
  if not exists(select 1 from public.profiles where id=u and (role='admin' or (role='moderator' and not p_admin))) then raise exception 'FORBIDDEN'; end if;
  return u;
end $$;
create or replace function public.moderation_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_mod();
  return jsonb_build_object(
   'clips',(select coalesce(jsonb_agg(to_jsonb(c)-'search_text'||jsonb_build_object('owner_name',p.nickname) order by c.updated_at),'[]') from public.clips c left join public.profiles p on p.id=c.owner_id where c.status='pending'),
   'reports',(select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('reporter',p.nickname,'target_name',
       case r.target_type when 'clip' then (select title from public.clips where id=r.target_id) when 'user' then (select nickname from public.profiles where id=r.target_id) end) order by r.created_at),'[]')
       from public.reports r left join public.profiles p on p.id=r.reporter_id where r.status='open'),
   'logs',(select coalesce(jsonb_agg(to_jsonb(l)||jsonb_build_object('moderator',p.nickname)),'[]') from (select * from public.moderation_logs order by created_at desc limit 50) l left join public.profiles p on p.id=l.moderator_id));
end $$;
create or replace function public.moderate(p_action text, p_target uuid, p_note text default '') returns void language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_mod(p_action in ('make_moderator','remove_moderator')); tt text := 'clip';
begin
  case p_action
    when 'approve' then update public.clips set status='approved', review_note='', published_at=coalesce(published_at,now()) where id=p_target and status='pending';
    when 'reject' then update public.clips set status='rejected', review_note=p_note where id=p_target and status='pending';
    when 'hide' then update public.clips set status='hidden', review_note=p_note where id=p_target;
    when 'unhide' then update public.clips set status=case when visibility='public' then 'pending' else 'draft' end where id=p_target and status='hidden';
    when 'ban' then tt:='user'; update public.profiles set banned_until=now()+interval '30 days' where id=p_target and role='user';
    when 'unban' then tt:='user'; update public.profiles set banned_until=null where id=p_target;
    when 'make_moderator' then tt:='user'; update public.profiles set role='moderator' where id=p_target and role='user';
    when 'remove_moderator' then tt:='user'; update public.profiles set role='user' where id=p_target and role='moderator';
    when 'resolve_report' then tt:='report'; update public.reports set status='resolved', resolved_at=now() where id=p_target and status='open';
    when 'dismiss_report' then tt:='report'; update public.reports set status='dismissed', resolved_at=now() where id=p_target and status='open';
    else raise exception 'BAD_REQUEST';
  end case;
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into public.moderation_logs(moderator_id,action,target_type,target_id,note) values (u,p_action,tt,p_target,coalesce(p_note,''));
end $$;
-- 최초 관리자 지정: 운영자가 private.config 에 넣어 둔 1회용 코드의 SHA-256 과 비교한다.
create or replace function public.claim_admin(p_code text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user();
begin
  if not private.rate_ok('claim_admin',u::text,5,'1 hour') then return false; end if;
  delete from private.config where key='admin_claim_sha256' and value=encode(extensions.digest(btrim(p_code),'sha256'),'hex');
  if not found then return false; end if;
  update public.profiles set role='admin' where id=u;
  insert into public.moderation_logs(moderator_id,action,target_type,target_id) values (u,'claim_admin','user',u);
  return true;
end $$;
create or replace function public.set_share_consent(p_video uuid, p_agree boolean) returns void language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); rid uuid;
begin
  select room_id into rid from public.completed_videos where id=p_video;
  if rid is null or not private.is_member(rid) then raise exception 'NOT_MEMBER'; end if;
  perform 1 from public.rooms where id=rid for update;
  if p_agree then insert into public.share_consents(video_id,user_id) values (p_video,u) on conflict do nothing;
  else delete from public.share_consents where video_id=p_video and user_id=u; end if;
  perform private.touch(rid);
end $$;

-- ═════════════ Edge Function 전용 (service_role 만 실행 가능) ═════════════
create or replace function public.svc_rate(p_bucket text, p_subject text, p_max int, p_seconds int) returns boolean language sql security definer set search_path='' as
$$ select private.rate_ok(p_bucket,p_subject,p_max,make_interval(secs=>p_seconds)) $$;
create or replace function public.svc_config(p_key text) returns text language sql stable security definer set search_path='' as
$$ select value from private.config where key=p_key $$;

create or replace function public.svc_submit_recording(p_user uuid, p_session uuid, p_segment uuid, p_path text, p_mime text, p_bytes int, p_duration int, p_lead int, p_offset int, p_gain real, p_effect text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.dubbing_sessions; old text; rec uuid;
begin
  perform private.lock_session_room(p_session);
  select * into s from public.dubbing_sessions where id=p_session for update;
  if not found or s.status<>'recording' then raise exception 'WRONG_PHASE'; end if;
  if exists(select 1 from public.profiles where id=p_user and banned_until>now()) then raise exception 'BANNED'; end if;
  if not exists(select 1 from public.dialogue_segments d join public.room_casts rc on rc.character_id=d.character_id and rc.room_id=s.room_id
    join public.room_members m on m.room_id=s.room_id and m.user_id=rc.user_id and m.state='active'
    where d.id=p_segment and d.clip_id=s.clip_id and rc.user_id=p_user) then raise exception 'NOT_YOUR_CHARACTER'; end if;
  select storage_path into old from public.recordings where session_id=p_session and segment_id=p_segment;
  insert into public.recordings(session_id,segment_id,user_id,storage_path,mime,bytes,duration_ms,lead_ms,offset_ms,gain,effect)
   values (p_session,p_segment,p_user,p_path,p_mime,p_bytes,p_duration,p_lead,p_offset,p_gain,p_effect)
   on conflict (session_id,segment_id) do update set user_id=excluded.user_id, storage_path=excluded.storage_path, mime=excluded.mime, bytes=excluded.bytes,
     duration_ms=excluded.duration_ms, lead_ms=excluded.lead_ms, offset_ms=excluded.offset_ms, gain=excluded.gain, effect=excluded.effect,
     attempt=public.recordings.attempt+1, created_at=now() returning id into rec;
  update public.room_members set is_done=false where room_id=s.room_id and user_id=p_user and is_done;
  perform private.touch(s.room_id);
  return jsonb_build_object('id',rec,'old_path',case when old is distinct from p_path then old end);
end $$;

-- 녹음 누락·미완료 참가자를 서버에서 확인한 뒤에만 합성 작업을 만든다.
create or replace function public.svc_begin_render(p_user uuid, p_room uuid, p_subtitles boolean default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.rooms; s public.dubbing_sessions; j public.render_jobs; miss int; waiting int; tok text; n int;
begin
  select * into r from public.rooms where id=p_room for update;
  if not found or not exists(select 1 from public.room_members where room_id=p_room and user_id=p_user and state='active') then raise exception 'NOT_MEMBER'; end if;
  select * into s from public.dubbing_sessions where id=r.session_id for update;
  if not found or s.status='cancelled' then raise exception 'WRONG_PHASE'; end if;
  update public.render_jobs set status='failed', error_code='TIMEOUT', error_message='합성 서버가 제시간에 응답하지 않았습니다', finished_at=now()
    where session_id=s.id and ((status='queued' and created_at<now()-interval '90 seconds') or (status='running' and started_at<now()-interval '5 minutes'));
  select * into j from public.render_jobs where session_id=s.id and status in ('queued','running');
  if found then return jsonb_build_object('ready',true,'job_id',j.id,'existing',true); end if;
  miss := private.missing_count(p_room);
  select count(*) into waiting from public.room_members m where m.room_id=p_room and m.state='active' and m.is_online and not m.is_done
    and exists(select 1 from public.room_casts rc where rc.room_id=p_room and rc.user_id=m.user_id);
  if miss>0 or (s.status='recording' and waiting>0) then return jsonb_build_object('ready',false,'missing',miss,'waiting',waiting); end if;
  if not private.rate_ok('render',p_room::text,20,'1 hour') then raise exception 'RATE_LIMITED'; end if;
  tok := encode(extensions.gen_random_bytes(32),'hex');
  select count(*)+1 into n from public.render_jobs where session_id=s.id;
  insert into public.render_jobs(session_id,room_id,subtitles,attempt) values (s.id,p_room,coalesce(p_subtitles,r.subtitles),n) returning * into j;
  insert into private.render_tokens values (j.id, encode(extensions.digest(tok,'sha256'),'hex'));
  update public.dubbing_sessions set status='rendering' where id=s.id;
  update public.rooms set status='rendering', subtitles=j.subtitles, watch_at=null where id=p_room;
  perform private.touch(p_room);
  return jsonb_build_object('ready',true,'job_id',j.id,'token',tok);
end $$;

create or replace function private.token_ok(p_job uuid, p_token text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from private.render_tokens where job_id=p_job and token_hash=encode(extensions.digest(coalesce(p_token,''),'sha256'),'hex')) $$;

create or replace function public.svc_claim_job(p_job uuid, p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.render_jobs; out jsonb;
begin
  if not private.token_ok(p_job,p_token) then raise exception 'BAD_TOKEN'; end if;
  perform 1 from public.rooms where id=(select room_id from public.render_jobs where id=p_job) for update;
  update public.render_jobs set status='running', started_at=now() where id=p_job and status='queued' returning * into j;
  if not found then raise exception 'NOT_QUEUED'; end if;
  perform private.touch(j.room_id);
  select jsonb_build_object('job_id',j.id,'session_id',j.session_id,'subtitles',j.subtitles,'video_path',c.video_path,'bgm_path',c.bgm_path,'audio_mode',c.audio_mode,'duration_ms',c.duration_ms,
    'segments',(select jsonb_agg(jsonb_build_object('start_ms',d.start_ms,'end_ms',d.end_ms,'text',d.text,'name',k.name,'color',k.color,'path',x.storage_path,'mime',x.mime,
       'lead_ms',x.lead_ms,'offset_ms',x.offset_ms,'gain',x.gain,'effect',x.effect) order by d.start_ms)
       from public.recordings x join public.dialogue_segments d on d.id=x.segment_id join public.clip_characters k on k.id=d.character_id where x.session_id=j.session_id)) into out
  from public.dubbing_sessions s join public.clips c on c.id=s.clip_id where s.id=j.session_id;
  return out;
end $$;

create or replace function public.svc_finish_job(p_job uuid, p_token text, p_ok boolean, p_path text, p_bytes bigint, p_duration int, p_code text, p_message text) returns void
language plpgsql security definer set search_path='' as $$
declare j public.render_jobs;
begin
  if not private.token_ok(p_job,p_token) then raise exception 'BAD_TOKEN'; end if;
  perform 1 from public.rooms where id=(select room_id from public.render_jobs where id=p_job) for update;
  update public.render_jobs set status=case when p_ok then 'done' else 'failed' end, finished_at=now(), output_path=p_path,
    error_code=case when p_ok then null else left(coalesce(p_code,'RENDER_FAILED'),40) end, error_message=case when p_ok then null else left(p_message,400) end
   where id=p_job and status in ('queued','running') returning * into j;
  delete from private.render_tokens where job_id=p_job;
  if j.id is null then raise exception 'NOT_RUNNING'; end if;
  if p_ok then
    insert into public.completed_videos(session_id,room_id,clip_id,job_id,storage_path,bytes,duration_ms,subtitles,voice_ids,cast_list)
      select j.session_id,j.room_id,s.clip_id,j.id,p_path,p_bytes,p_duration,j.subtitles,
        (select coalesce(array_agg(distinct x.user_id),'{}') from public.recordings x where x.session_id=s.id),
        (select coalesce(jsonb_agg(distinct jsonb_build_object('character',k.name,'nickname',p.nickname,'avatar',p.avatar)),'[]') from public.recordings x
          join public.dialogue_segments d on d.id=x.segment_id join public.clip_characters k on k.id=d.character_id join public.profiles p on p.id=x.user_id where x.session_id=s.id)
      from public.dubbing_sessions s where s.id=j.session_id;
    update public.dubbing_sessions set status='done', completed_at=now() where id=j.session_id;
    update public.rooms set status='finished' where id=j.room_id and session_id=j.session_id;
  else
    update public.dubbing_sessions set status='failed' where id=j.session_id;
  end if;
  perform private.touch(j.room_id);
end $$;

create or replace function public.svc_set_verified(p_clip uuid, p_user uuid, p_ok boolean) returns void language sql security definer set search_path='' as
$$ update public.clips set media_verified=p_ok where id=p_clip and owner_id=p_user $$;

create or replace function public.svc_shared_video(p_video uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('path',v.storage_path,'title',c.title,'poster_path',c.poster_path,'expires_at',v.expires_at,'clip_id',c.id,
     'cast',v.cast_list)
  from public.completed_videos v join public.clips c on c.id=v.clip_id
  where v.id=p_video and v.expires_at>now() and c.status<>'hidden' and cardinality(v.voice_ids)>0
    and not exists(select 1 from unnest(v.voice_ids) x where not exists(select 1 from public.share_consents sc where sc.video_id=v.id and sc.user_id=x))
    and not exists(select 1 from public.reports rp where rp.target_type='video' and rp.target_id=v.id and rp.status in ('open','resolved')) $$;

-- 내 음성 지우기: 내 녹음 + 내 목소리가 섞인 결과 영상. 저장소 경로를 돌려주면 Edge Function 이 파일을 지운다.
create or replace function public.svc_forget_voice(p_user uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare recs jsonb; vids jsonb; rid uuid;
begin
  perform 1 from public.rooms where id in (select v.room_id from public.completed_videos v where p_user=any(v.voice_ids) union select s.room_id from public.recordings x join public.dubbing_sessions s on s.id=x.session_id where x.user_id=p_user) order by id for update;
  select coalesce(jsonb_agg(name),'[]') into recs from storage.objects where bucket_id='recordings' and (storage.foldername(name))[2]=p_user::text;
  with gone as (delete from public.completed_videos v where p_user=any(v.voice_ids) returning v.storage_path)
    select coalesce(jsonb_agg(storage_path),'[]') into vids from gone;
  for rid in select distinct s.room_id from public.recordings x join public.dubbing_sessions s on s.id=x.session_id where x.user_id=p_user loop perform private.touch(rid); end loop;
  delete from public.recordings where user_id=p_user;
  return jsonb_build_object('recordings',recs,'results',vids);
end $$;

-- 정기 정리: 만료 결과, 48시간 지난 녹음, 고아 파일, 오래된 방
create or replace function public.svc_cleanup() returns jsonb language plpgsql security definer set search_path='' as $$
declare recs jsonb; vids jsonb; packs jsonb;
begin
  delete from public.completed_videos where expires_at<now();
  delete from public.rooms where updated_at<now()-interval '8 days';
  update public.rooms set status='closed' where status='lobby' and updated_at<now()-interval '12 hours';
  delete from public.recordings where created_at<now()-interval '48 hours';
  delete from private.rate_events where at<now()-interval '1 day';
  select coalesce(jsonb_agg(name),'[]') into recs from (select name from storage.objects o where bucket_id='recordings' and created_at<now()-interval '2 hours'
     and not exists(select 1 from public.recordings x where x.storage_path=o.name) limit 500) q;
  select coalesce(jsonb_agg(name),'[]') into vids from (select name from storage.objects o where bucket_id='results' and created_at<now()-interval '1 hour'
     and not exists(select 1 from public.completed_videos v where v.storage_path=o.name) limit 500) q;
  select coalesce(jsonb_agg(name),'[]') into packs from (select name from storage.objects o where bucket_id='packs' and created_at<now()-interval '1 day'
     and not exists(select 1 from public.clips c where o.name in (c.video_path,c.poster_path,c.bgm_path)) and not exists(select 1 from public.clip_characters k where k.image_path=o.name) limit 500) q;
  return jsonb_build_object('recordings',recs,'results',vids,'packs',packs);
end $$;
create or replace function public.delete_pack(p_clip uuid) returns void language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user();
begin
  if exists(select 1 from public.rooms where clip_id=p_clip and status in ('recording','rendering') and updated_at>now()-interval '1 hour') then raise exception 'CLIP_IN_USE'; end if;
  delete from public.clips where id=p_clip and owner_id=u; if not found then raise exception 'NOT_FOUND'; end if; end $$;

-- ───────────── 실행 권한 ─────────────
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
grant execute on function public.search_clips, public.get_clip, public.open_rooms to anon;
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' loop
    if f.proname like 'svc\_%' then execute format('grant execute on function %s to service_role', f.sig);
    else execute format('grant execute on function %s to authenticated, service_role', f.sig); end if;
  end loop; end $$;
grant execute on function private.is_mod(), private.is_member(uuid), private.is_session_member(uuid), private.can_view_clip(uuid), private.try_uuid(text), private.storage_used(uuid) to anon, authenticated, service_role;
