const M: Record<string, string> = {
  NOT_AUTHENTICATED: '로그인이 풀렸어요. 새로고침해 주세요.', PROFILE_REQUIRED: '닉네임을 먼저 정해 주세요.', BANNED: '운영 정책 위반으로 이용이 제한된 계정이에요.', BAD_NICKNAME: '닉네임은 1~12자로 입력해 주세요.',
  RATE_LIMITED: '요청이 너무 많아요. 잠시 뒤에 다시 시도해 주세요.', ROOM_NOT_FOUND: '방을 찾을 수 없어요. 코드를 확인해 주세요.', NOT_MEMBER: '이 방의 참가자가 아니에요.', HOST_ONLY: '방장만 할 수 있어요.',
  KICKED: '방장이 내보낸 방에는 다시 들어갈 수 없어요.', CODE_EXPIRED: '만료된 초대 코드예요. 방장에게 새 코드를 요청하세요.', ALREADY_STARTED: '이미 더빙을 시작한 방이에요.', ROOM_FULL: '방이 가득 찼어요.',
  WRONG_PHASE: '지금 단계에서는 할 수 없어요.', CLIP_UNAVAILABLE: '지금은 쓸 수 없는 영상이에요.', CHARACTER_TAKEN: '다른 사람이 이미 고른 캐릭터예요.', CAST_INCOMPLETE: '모든 캐릭터에 담당자가 있어야 시작할 수 있어요.',
  NOT_ALL_READY: '아직 준비하지 않은 참가자가 있어요.', MISSING_RECORDINGS: '녹음하지 않은 대사가 남아 있어요.', NOT_YOUR_CHARACTER: '내가 맡은 캐릭터가 아니에요.', RENDER_IN_PROGRESS: '영상을 합성하는 중이에요.',
  BAD_FILE: '파일 형식이 올바르지 않아요.', FILE_NOT_FOUND: '업로드한 파일을 찾지 못했어요.', NO_VIDEO: '영상을 먼저 올려 주세요.', MEDIA_NOT_VERIFIED: '영상을 올리고 저장한 뒤 공개할 수 있어요.', NO_SEGMENTS: '대사 구간을 하나 이상 만들어 주세요.',
  RIGHTS_REQUIRED: '권리 확인과 권리자·허가 근거 입력이 필요해요.', SEGMENT_OUT_OF_RANGE: '영상 길이를 벗어난 대사가 있어요.', TOO_LARGE: '캐릭터 12명, 대사 80줄까지 저장할 수 있어요.', CLIP_IN_USE: '지금 이 팩으로 더빙 중인 방이 있어요.', CLIP_HIDDEN: '운영자가 숨긴 팩은 수정할 수 없어요.',
  CONTACT_REQUIRED: '연락처와 상세 내용을 입력해 주세요.', FORBIDDEN: '권한이 없어요.', NOT_FOUND: '대상을 찾을 수 없어요.', NOT_SHARED: '공유되지 않았거나 만료된 영상이에요.', SERVER_ERROR: '서버에 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.', OFFLINE: '네트워크 연결을 확인해 주세요.',
  NO_WORKER: '합성 서버가 연결되어 있지 않아요.', WORKER_UNREACHABLE: '합성 서버에 연결하지 못했어요.', TIMEOUT: '합성 서버가 제시간에 응답하지 않았어요.', FFMPEG_FAILED: '영상을 합치는 중에 오류가 났어요.', DOWNLOAD_FAILED: '합성 서버가 녹음 파일을 받지 못했어요.', UPLOAD_FAILED: '결과를 저장하지 못했어요.', BAD_VIDEO: '원본 영상을 읽지 못했어요.', BAD_MEDIA: '지원하지 않는 파일이 섞여 있어요.',
};
export class AppError extends Error { constructor(public code: string) { super(M[code] ?? '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.'); } }
export const errorText = (code: string | null | undefined) => M[code ?? ''] ?? '알 수 없는 오류가 났어요.';
export function toError(e: unknown): AppError {
  if (e instanceof AppError) return e;
  const m = (e as any)?.message ?? ''; if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return new AppError('OFFLINE');
  const c = /\b[A-Z]{2,}(?:_[A-Z]+)*\b/.exec(m)?.[0]; if (c && M[c]) return new AppError(c);
  console.error(e); return new AppError('SERVER_ERROR');
}
