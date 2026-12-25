export type Character = { id: string; clip_id: string; name: string; description: string; color: string; image_path: string; sort: number };
export type Segment = { id: string; clip_id: string; character_id: string; start_ms: number; end_ms: number; text: string; direction: string; sort: number };
export type AudioMode = 'keep' | 'mute_dialogue' | 'mute_all';
export type Clip = {
  id: string; slug: string | null; owner_id: string | null; title: string; description: string; category: string; language: string; tags: string[]; game_title: string | null;
  license_type: string; rights_holder: string; rights_note: string; source_url: string; video_path: string; poster_path: string; bgm_path: string; audio_mode: AudioMode; duration_ms: number;
  media_verified: boolean; visibility: 'private' | 'unlisted' | 'public'; status: 'draft' | 'pending' | 'approved' | 'rejected' | 'hidden'; review_note: string;
  play_count: number; like_count: number; favorite_count: number; character_count: number; published_at: string | null;
  owner: { id: string; nickname: string; avatar: string } | null; characters: Character[]; segments: Segment[]; liked: boolean; favorited: boolean;
};
export type ClipCardData = Pick<Clip, 'id' | 'title' | 'description' | 'category' | 'tags' | 'game_title' | 'language' | 'poster_path' | 'duration_ms' | 'play_count' | 'like_count' | 'favorite_count' | 'character_count' | 'owner_id' | 'status' | 'visibility'> & { owner_name: string | null };
export type Effect = 'none' | 'radio' | 'echo' | 'cave';
export type Recording = { id: string; session_id: string; segment_id: string; user_id: string; storage_path: string; mime: string; bytes: number; duration_ms: number; lead_ms: number; offset_ms: number; gain: number; effect: Effect; attempt: number; created_at: string };
export type Member = { user_id: string; nickname: string; avatar: string; is_ready: boolean; mic_ok: boolean; is_done: boolean; is_online: boolean; state: 'active' | 'left' | 'kicked' };
export type Room = {
  id: string; code: string; code_expires_at: string; host_id: string; clip_id: string | null; session_id: string | null; status: 'lobby' | 'recording' | 'rendering' | 'finished' | 'closed';
  is_private: boolean; max_players: number; subtitles: boolean; watch_at: string | null; version: number; now: number; members: Member[]; casts: { character_id: string; user_id: string }[]; clip: Clip | null; recordings: Recording[];
  job: { id: string; status: 'queued' | 'running' | 'done' | 'failed'; error_code: string | null; error_message: string | null; created_at: string; started_at: string | null; attempt: number } | null;
  video: { id: string; storage_path: string; subtitles: boolean; duration_ms: number; bytes: number; expires_at: string; created_at: string; consents: string[]; voices: string[]; job_id: string } | null;
};
export const CATEGORIES: Record<string, string> = { fantasy: '판타지', sf: 'SF', action: '액션', comedy: '코미디', animation: '애니메이션', game_pv: '게임 PV', game_teaser: '게임 티저', movie: '영화', drama: '드라마', meme: '밈' };
export const EFFECTS: Record<Effect, string> = { none: '기본', radio: '무전기', echo: '메아리', cave: '동굴' };
