import { parseLineKey } from "../components/route/lineStyle";
import type { Show } from "../types/show";
import type {
  Destination,
  ReturnShow,
  RouteSegment,
  RouteStep,
} from "../types/return";
import { formatDateRange, formatShowDate, formatTime } from "../utils/show";
import type {
  ExitEstimate,
  KopisPerformanceDetail,
  KopisPerformanceItem,
  PerformanceSession,
  PlaceItem,
  TransitRoute,
} from "./types";

// KOPIS 공연 → 홈 '다가오는 공연' 카드
export function toShowCard(p: KopisPerformanceItem): Show {
  return {
    id: p.kopis_id,
    title: p.concert_name,
    date: formatDateRange(p.start_date, p.end_date),
    venue: p.venue_name,
  };
}

// 공연 상세 + 고른 날짜·회차 → 귀가 계획에서 쓰는 공연 정보 (출발지는 공연장)
export function toReturnShow(
  detail: KopisPerformanceDetail,
  performanceDate: string,
  session: PerformanceSession & { scheduled_start_at: string },
): ReturnShow {
  return {
    kopisId: detail.kopis_id,
    title: detail.concert_name,
    artistName: detail.artist_names.join(", "),
    date: formatShowDate(session.scheduled_start_at),
    venue: detail.venue_name,
    sessionSequence: session.sequence,
    startAt: session.scheduled_start_at,
    performanceDate,
  };
}

// 장소 검색 결과 → 귀가 목적지 (도로명 주소가 있으면 우선)
export function toDestination(place: PlaceItem): Destination {
  return {
    placeId: place.id,
    name: place.name,
    address: place.road_address || place.address || "",
    latitude: place.location.latitude,
    longitude: place.location.longitude,
  };
}

export type ExitView = {
  // 권장 퇴장 시각 (timestamp ms)과 "HH:mm"
  exitAt: number;
  exitTime: string;
  // 예상 종료 시각: 가운데 값(p50)과 범위(p50~p90)
  endMid: string;
  endFrom: string;
  endTo: string;
  // 공연장 기본 퇴장 소요 시간. 서버에 없으면 null
  crowdMinutes: number | null;
};

// AI 퇴장 예상 → 결과 화면에서 쓰는 값
// 서버가 퇴장 예상 시각을 못 주면(공연장 기본 퇴장 시간 없음 등) p90 종료 시각을 기준으로 해요
export function toExitView(estimate: ExitEstimate): ExitView {
  const crowd = estimate.default_exit_min;
  const exitAt = estimate.estimated_exit_at
    ? Date.parse(estimate.estimated_exit_at)
    : Date.parse(estimate.p90_end_time) + (crowd ?? 0) * 60_000;
  return {
    exitAt,
    exitTime: formatTime(new Date(exitAt).toISOString()),
    endMid: formatTime(estimate.p50_end_time),
    endFrom: formatTime(estimate.p50_end_time),
    endTo: formatTime(estimate.p90_end_time),
    crowdMinutes: crowd,
  };
}

export type TransitView = {
  totalMinutes: number;
  depart: string;
  arrive: string;
  segments: RouteSegment[];
  steps: RouteStep[];
};

// 경로 후보 중 가장 빨리 도착하는 경로 (같으면 환승이 적은 경로)
export function pickBestRoute(routes: TransitRoute[]): TransitRoute | null {
  if (routes.length === 0) return null;
  return [...routes].sort(
    (a, b) =>
      a.total_duration_sec - b.total_duration_sec || a.transfers - b.transfers,
  )[0];
}

const STEP_TITLE = { walk: "도보 이동", subway: "지하철 이동", bus: "버스 이동" };

// 환승 안내는 "왕십리(성동구청)왕십리역 환승"처럼 역 이름이 이어져 와서 "역 이름 + 환승"으로 줄여요
function stepTitle(
  guidance: string | null | undefined,
  stops: { name: string }[],
  fallback: string,
): string {
  const text = guidance?.trim();
  if (!text) return fallback;
  if (text.endsWith("환승") && stops.length > 0) {
    return `${stops[stops.length - 1].name} 환승`;
  }
  return text;
}

// 대중교통 경로 → 경로 상세 화면 값. 출발 시각(departAt)부터 단계별 시각을 이어서 계산해요
export function toTransitView(
  route: TransitRoute,
  departAt: number,
  originName: string,
  destinationName: string,
  destinationDesc = "귀가 목적지",
): TransitView {
  const time = (ms: number) => formatTime(new Date(ms).toISOString());
  const steps: RouteStep[] = [
    { time: time(departAt), title: originName, desc: "공연장에서 출발", kind: "start" },
  ];
  const segments: RouteSegment[] = [];

  let cursor = departAt;
  for (const step of route.steps) {
    if (step.duration_sec <= 0) continue;
    const mode =
      step.mode === "subway" || step.mode === "bus" ? step.mode : "walk";
    const minutes = Math.max(1, Math.round(step.duration_sec / 60));
    const stops = step.stops ?? [];
    const vehicle = step.vehicles?.[0];
    const line =
      mode === "subway" ? parseLineKey(vehicle?.name) : undefined;
    const range =
      stops.length >= 2 ? ` · ${stops[0].name} → ${stops[stops.length - 1].name}` : "";

    steps.push({
      time: time(cursor),
      title: stepTitle(step.guidance, stops, STEP_TITLE[mode]),
      desc: `${minutes}분${range}`,
      kind: "board",
      line,
      lineLabel: mode === "walk" ? undefined : vehicle?.name,
    });
    segments.push({ type: mode, flex: step.duration_sec, line });
    cursor += step.duration_sec * 1000;
  }

  const arriveAt = departAt + route.total_duration_sec * 1000;
  steps.push({
    time: time(arriveAt),
    title: destinationName,
    desc: destinationDesc,
    kind: "end",
  });

  return {
    totalMinutes: Math.round(route.total_duration_sec / 60),
    depart: time(departAt),
    arrive: time(arriveAt),
    segments,
    steps,
  };
}
