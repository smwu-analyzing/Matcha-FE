const KEY = "matcha:installation-id";

let inMemory: string | null = null;

// 로그인이 없어서 브라우저마다 UUID를 만들어 두고 알림 API의 식별자로 써요
export function getInstallationId(): string {
  if (inMemory) return inMemory;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      inMemory = saved;
      return saved;
    }
  } catch {
    // 저장소를 못 쓰면 이번 방문 동안만 유지해요
  }
  inMemory = crypto.randomUUID();
  try {
    localStorage.setItem(KEY, inMemory);
  } catch {
    // 저장 실패는 무시해요
  }
  return inMemory;
}
