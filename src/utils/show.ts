const KST = "Asia/Seoul";

type Parts = Record<string, string>;

function kstParts(date: Date): Parts {
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: KST,
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

// 오늘 날짜 (한국 시간, YYYY-MM-DD)
export function todayKst(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: KST }).format(new Date());
}

// "2026-12-05T18:00:00+09:00" → "18:00"
export function formatTime(iso: string): string {
  const p = kstParts(new Date(iso));
  return `${p.hour}:${p.minute}`;
}

// "2026-12-05T18:00:00+09:00" → "12/05(토) 18:00"
export function formatShowDate(iso: string): string {
  const p = kstParts(new Date(iso));
  return `${p.month}/${p.day}(${p.weekday}) ${p.hour}:${p.minute}`;
}

// "2026-12-05" → { label: "12/05", day: "토", month: 12, dayOfMonth: 5 }
export function describeDate(yyyyMmDd: string) {
  const date = new Date(`${yyyyMmDd}T12:00:00+09:00`);
  const p = kstParts(date);
  return {
    label: `${p.month}/${p.day}`,
    day: p.weekday,
    month: Number(p.month),
    dayOfMonth: Number(p.day),
  };
}

// ("2026-12-05", "2026-12-07") → "12/05(토) ~ 12/07(월)", 같은 날이면 "12/05(토)"
export function formatDateRange(start: string, end: string): string {
  const a = describeDate(start);
  const first = `${a.label}(${a.day})`;
  if (start === end) return first;
  const b = describeDate(end);
  return `${first} ~ ${b.label}(${b.day})`;
}

// timestamp(ms) → "HH:mm" (한국 시간)
export function formatClock(ms: number): string {
  return formatTime(new Date(ms).toISOString());
}
