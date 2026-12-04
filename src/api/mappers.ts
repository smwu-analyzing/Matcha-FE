import type { Show } from "../types/show";
import type { Destination, ReturnShow } from "../types/return";
import { formatDateRange, formatShowDate } from "../utils/show";
import type {
  KopisPerformanceDetail,
  KopisPerformanceItem,
  PerformanceSession,
  PlaceItem,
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
