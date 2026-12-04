import type { Show } from "../types/show";
import type { Destination, ReturnShow } from "../types/return";
import { formatShowDate } from "../utils/show";
import type { PerformanceItem, PlaceItem } from "./types";

// 공연 회차 → 귀가 계획에서 쓰는 공연 정보 (출발지는 공연장)
export function toReturnShow(p: PerformanceItem): ReturnShow {
  return {
    performanceId: p.id,
    title: p.concert_name,
    artistName: p.artist_name,
    date: formatShowDate(p.scheduled_start_at),
    venue: p.venue.name,
    venueLocation: p.venue.location,
    startAt: p.scheduled_start_at,
    performanceDate: p.performance_date,
  };
}

// 공연 회차 → 홈 '다가오는 공연' 카드
export function toShowCard(p: PerformanceItem): Show {
  return {
    id: p.id,
    title: p.concert_name,
    date: formatShowDate(p.scheduled_start_at),
    venue: p.venue.name,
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
