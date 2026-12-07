import { parseLineKey } from "../components/route/lineStyle";
import type { TrainRisk } from "../utils/trainPlan";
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
  ExitRecommendation,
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
  // 퇴장 혼잡으로 걸리는 시간(분). 없으면 0
  crowdMinutes: number;
  depart: string;
  arrive: string;
  // 도착 시각(timestamp ms)
  arriveAt: number;
  // 첫 지하철을 타는 시각(timestamp ms). 지하철 구간이 없으면 null
  boardAt: number | null;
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

const STEP_TITLE = {
  walk: "도보 이동",
  subway: "지하철 이동",
  bus: "버스 이동",
};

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

type LatLng = { latitude: number; longitude: number };

// 두 좌표 사이 직선거리(m)
function distanceM(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

type TransitViewOptions = {
  destinationDesc?: string;
  // 공연장에서 나온 뒤 걸리는 퇴장 혼잡 시간(분). 출발 시각이 '자리에서 일어나는 시각'일 때 넣어요
  crowdMin?: number;
  // 출발지·도착지 좌표. 있으면 빠진 도보 시간을 앞뒤로 나눠요
  origin?: LatLng;
  destination?: LatLng;
};

// 대중교통 경로 → 경로 상세 화면 값. 출발 시각(departAt)부터 단계별 시각을 이어서 계산해요
// 카카오 경로는 총 시간(total_duration_sec)에 '출발지 → 첫 승차 장소', '마지막 하차 장소 → 도착지' 도보가 들어 있는데
// 단계(steps)에는 이 두 구간이 없어요. 총 시간에서 단계 합을 뺀 만큼을 앞뒤 도보로 채워요
export function toTransitView(
  route: TransitRoute,
  departAt: number,
  originName: string,
  destinationName: string,
  options: TransitViewOptions = {},
): TransitView {
  const { destinationDesc = "귀가 목적지", origin, destination } = options;
  const crowdMin = Math.max(0, Math.round(options.crowdMin ?? 0));
  const time = (ms: number) => formatTime(new Date(ms).toISOString());
  const steps: RouteStep[] = [
    {
      time: time(departAt),
      title: originName,
      desc: "공연장에서 출발",
      kind: "start",
    },
  ];
  const segments: RouteSegment[] = [];

  let cursor = departAt;
  if (crowdMin > 0) {
    steps.push({
      time: time(cursor),
      title: "퇴장 혼잡",
      desc: `약 ${crowdMin}분`,
      kind: "board",
    });
    segments.push({ type: "crowd", flex: crowdMin * 60 });
    cursor += crowdMin * 60_000;
  }

  const used = route.steps
    .filter((st) => st.duration_sec > 0)
    .reduce((sum, st) => sum + st.duration_sec, 0);
  const gapSec = Math.max(0, route.total_duration_sec - used);
  // 선 좌표로 앞(출발지 → 첫 지점)과 뒤(마지막 지점 → 도착지)의 거리를 재서 빠진 시간을 나눠요
  const firstPoint = route.steps.find((st) => st.route_points?.length)
    ?.route_points?.[0];
  const lastWithPoints = [...route.steps]
    .reverse()
    .find((st) => st.route_points?.length);
  const lastPoint =
    lastWithPoints?.route_points?.[lastWithPoints.route_points.length - 1];
  const leadDist =
    origin && firstPoint
      ? distanceM(origin, { latitude: firstPoint[0], longitude: firstPoint[1] })
      : 0;
  const trailDist =
    destination && lastPoint
      ? distanceM(
          { latitude: lastPoint[0], longitude: lastPoint[1] },
          destination,
        )
      : 0;
  const trailSec =
    leadDist + trailDist > 0
      ? Math.round((gapSec * trailDist) / (leadDist + trailDist))
      : 0;
  const leadSec = gapSec - trailSec;
  const firstStop = route.steps.find((st) => st.stops?.length)?.stops?.[0]
    ?.name;
  const lastStops = [...route.steps]
    .reverse()
    .find((st) => st.stops?.length)?.stops;
  const lastStop = lastStops?.[lastStops.length - 1]?.name;
  const walkStep = (
    sec: number,
    from: string | undefined,
    to: string | undefined,
  ) => {
    const minutes = Math.max(1, Math.round(sec / 60));
    const range = from && to ? ` · ${from} → ${to}` : "";
    steps.push({
      time: time(cursor),
      title: "도보 이동",
      desc: `${minutes}분${range}`,
      kind: "board",
    });
    segments.push({ type: "walk", flex: sec });
    cursor += sec * 1000;
  };

  // 앞쪽 도보는 1분 이상일 때만 보여줘요
  if (leadSec >= 60) walkStep(leadSec, originName, firstStop);
  let boardAt: number | null = null;
  for (const step of route.steps) {
    if (step.duration_sec <= 0) continue;
    const mode =
      step.mode === "subway" || step.mode === "bus" ? step.mode : "walk";
    const minutes = Math.max(1, Math.round(step.duration_sec / 60));
    const stops = step.stops ?? [];
    const vehicle = step.vehicles?.[0];
    const line = mode === "subway" ? parseLineKey(vehicle?.name) : undefined;
    const range =
      stops.length >= 2
        ? ` · ${stops[0].name} → ${stops[stops.length - 1].name}`
        : "";
    if (mode === "subway" && boardAt === null) boardAt = cursor;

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
  if (trailSec >= 60) walkStep(trailSec, lastStop, destinationName);

  // 1분 미만으로 남은 시간은 도착 시각에만 반영해요
  const arriveAt = departAt + (crowdMin * 60 + route.total_duration_sec) * 1000;
  steps.push({
    time: time(arriveAt),
    title: destinationName,
    desc: destinationDesc,
    kind: "end",
  });

  return {
    totalMinutes: Math.round((crowdMin * 60 + route.total_duration_sec) / 60),
    crowdMinutes: crowdMin,
    depart: time(departAt),
    arrive: time(arriveAt),
    arriveAt,
    boardAt,
    segments,
    steps,
  };
}

// ---- 권장 퇴장 시각 응답(서버 계산)을 화면 값으로 ----

const parseMs = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

// 서버 risk: safe 끝까지 관람 / caution P80 종료 이후 / warn P50 종료 이후 / danger 공연 중간에 퇴장 / unknown 막차 확인 불가
// word는 무엇을 놓치는지: 지하철 막차(last_train)면 "막차", 기차(train)면 "기차"
function riskView(risk: string, word: string): TrainRisk | null {
  switch (risk) {
    case "safe":
      return {
        status: "safe",
        label: "위험도 낮음",
        level: 1,
        message: `끝까지 관람해도 ${word} 시간에 여유 있어요.`,
      };
    case "caution":
      return {
        status: "caution",
        label: "위험도 보통",
        level: 2,
        message: `공연이 예상보다 길어지면 ${word}가 빠듯할 수 있어요.`,
      };
    case "warn":
      return {
        status: "warn",
        label: "위험도 높음",
        level: 3,
        message: `끝까지 관람하면 ${word}가 빠듯해요. 권장 시각에 맞춰 나가세요.`,
      };
    case "danger":
      // TODO: 디자인 확인 필요 (라벨 문구)
      return {
        status: "danger",
        label: "위험도 매우 높음",
        level: 3,
        message: `공연 도중에 나가야 ${word}를 탈 수 있어요.`,
      };
    default:
      return null;
  }
}

// 막차를 확인하지 못한 이유(코드) → 안내 문구
function lastTrainReasonText(reason: string | null): string {
  switch (reason) {
    case "BUS_ROUTE":
      return "버스가 포함된 경로라 막차를 확인할 수 없어요.";
    case "TRANSIT_ROUTE_NOT_FOUND":
      return "이 목적지까지 대중교통 경로를 찾지 못해 막차를 확인할 수 없어요.";
    default:
      return "일시적으로 막차를 확인할 수 없어요.";
  }
}

export type RecommendationView = {
  // 서버가 계산한 권장 퇴장 시각 (ms)
  recommendedExitAt: number | null;
  // 이 시각 안에 공연장을 나서야 해요 (ms)
  latestLeaveAt: number | null;
  // 알 수 없는 값이거나 unknown이면 null (화면에 위험도를 안 보여줘요)
  risk: TrainRisk | null;
  // 막차를 확인했을 때만 값이 있어요
  lastTrainAt: number | null;
  boardingStation: string | null;
  // 막차를 확인하지 못한 이유 (있으면 안내에 써요)
  reason: string | null;
};

export function toRecommendationView(
  rec: ExitRecommendation,
): RecommendationView {
  const lt = rec.last_train;
  // 막차를 확인했으면(탈 수 있든 놓쳤든) 시각이 와요
  const checked = lt?.status === "available" || lt?.status === "missed";
  const word = rec.limited_by === "train" ? "기차" : "막차";
  return {
    recommendedExitAt: parseMs(rec.recommended_exit_at),
    latestLeaveAt: parseMs(rec.latest_leave_at),
    risk: riskView(rec.risk, word),
    lastTrainAt: checked ? parseMs(lt?.last_departure_at) : null,
    boardingStation: checked ? (lt?.boarding_station ?? null) : null,
    // 확인하지 못했을 때만 이유를 안내해요
    reason:
      rec.risk === "unknown" || lt?.status === "unknown"
        ? lastTrainReasonText(lt?.reason ?? null)
        : null,
  };
}
