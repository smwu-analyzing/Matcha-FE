import {
  pickBestRoute,
  toExitView,
  toRecommendationView,
  toTransitView,
} from "../api/mappers";
import type { PlaceItem } from "../api/types";
import { useReturnStore } from "../stores/returnStore";
import { formatClock } from "../utils/show";
import { parseTrainDeparture, planForTrain } from "../utils/trainPlan";
import { useExitAnalysis } from "./useExitAnalysis";
import { useExitRecommendation } from "./useExitRecommendation";
import { usePlaceSearch } from "./usePlaceSearch";
import { usePublicTransit } from "./usePublicTransit";

// 기차 정보 상태: none 등록 안 함 / unreadable 날짜·시각을 못 읽음 / past 공연 시작 전 출발 / ok
export type TrainStatus = "none" | "unreadable" | "past" | "ok";
export type RouteTarget = {
  kind: "station" | "destination";
  name: string;
  latitude: number;
  longitude: number;
};

// 검색 결과 중 기차역을 우선으로 골라요 (서울역 → 지하철역보다 기차역)
function pickStation(items: PlaceItem[] | undefined): PlaceItem | null {
  if (!items || items.length === 0) return null;
  return items.find((p) => p.category_name?.includes("기차")) ?? items[0];
}

// 귀가 계획에 필요한 값을 한 번에 모아요: AI 퇴장 예상 + 대중교통 경로 + 등록한 기차
// 결과 화면과 경로 상세가 같은 요청을 쓰니 한 번만 불러와요
export function useReturnPlan() {
  const { show, destination, trains, selectedTrainId } = useReturnStore();

  const analysis = useExitAnalysis(show);
  const venue = analysis.data?.venue;
  const exit = analysis.data ? toExitView(analysis.data.estimate) : null;

  const train = trains.find((t) => t.id === selectedTrainId) ?? null;
  const trainDepartAt =
    train && show ? parseTrainDeparture(train, show.performanceDate) : null;
  const showStartAt = show ? Date.parse(show.startAt) : null;

  let trainStatus: TrainStatus = "none";
  if (train) {
    if (trainDepartAt === null) trainStatus = "unreadable";
    else if (showStartAt !== null && trainDepartAt <= showStartAt)
      trainStatus = "past";
    else trainStatus = "ok";
  }

  // 기차를 타야 하면 그 기차의 출발역 좌표를 찾아서, 공연장 → 출발역 경로를 구해요
  const station = usePlaceSearch(
    trainStatus === "ok" && train ? train.from : "",
  );
  const stationPlace = pickStation(station.data?.items);

  let target: RouteTarget | null = null;
  if (trainStatus === "ok" && stationPlace) {
    target = {
      kind: "station",
      name: stationPlace.name,
      latitude: stationPlace.location.latitude,
      longitude: stationPlace.location.longitude,
    };
  } else if (destination) {
    target = {
      kind: "destination",
      name: destination.name,
      latitude: destination.latitude,
      longitude: destination.longitude,
    };
  }
  // 출발역을 찾는 중에는 경로를 먼저 부르지 않아요
  const targetReady = !station.isLoading && target !== null;

  const transit = usePublicTransit(
    venue && target && targetReady
      ? {
          origin_latitude: venue.location.latitude,
          origin_longitude: venue.location.longitude,
          destination_latitude: target.latitude,
          destination_longitude: target.longitude,
          origin_name: venue.name.slice(0, 100),
          destination_name: target.name.slice(0, 100),
        }
      : null,
  );
  const route = transit.data ? pickBestRoute(transit.data.routes) : null;

  // 서버가 계산한 권장 퇴장 시각·막차 위험도. 실패하거나 unknown이면 아래 plan(직접 계산)을 써요
  // 기차를 탈 때 destination은 기차 출발역이에요 (서버는 공연장 → 출발역까지만 계산해요)
  const performanceId = analysis.data?.performanceId;
  const recommendation = useExitRecommendation(
    performanceId !== undefined && target && targetReady
      ? {
          performance_id: performanceId,
          destination: {
            latitude: target.latitude,
            longitude: target.longitude,
            name: target.name.slice(0, 100),
          },
          // 기차 시각은 목적지가 기차 출발역일 때만 보내요 (최종 귀가지에는 붙이지 않아요)
          ...(trainStatus === "ok" &&
          trainDepartAt !== null &&
          target.kind === "station"
            ? { train_departure_at: new Date(trainDepartAt).toISOString() }
            : {}),
        }
      : null,
  );
  const serverPlan = recommendation.data
    ? toRecommendationView(recommendation.data)
    : null;

  const plan =
    exit &&
    route &&
    trainStatus === "ok" &&
    trainDepartAt !== null &&
    showStartAt !== null
      ? planForTrain({
          expectedExitAt: exit.exitAt,
          transitSec: route.total_duration_sec,
          trainDepartAt,
          showStartAt,
        })
      : null;

  // 출발 시각: 서버가 계산한 권장 퇴장 시각이 있으면 그걸 쓰고, 없으면 직접 계산한 값을 써요
  // 서버 값은 '자리에서 일어나는 시각'이라 공연장을 빠져나오는 시간(퇴장 혼잡)을 따로 더해요
  const serverExitAt = serverPlan?.recommendedExitAt ?? null;
  const departAt =
    serverExitAt ?? plan?.recommendedExitAt ?? exit?.exitAt ?? null;
  const crowdMin =
    serverExitAt !== null
      ? (venue?.default_exit_min ?? exit?.crowdMinutes ?? 0)
      : 0;

  // 기차를 타면 역에 도착한 뒤 탑승까지 남는 시간을 안내해요
  const arriveAtTarget =
    departAt !== null && route
      ? departAt + (crowdMin * 60 + route.total_duration_sec) * 1000
      : null;
  const trainAtMs = plan?.trainDepartAt ?? null;
  const spareMin =
    arriveAtTarget !== null && trainAtMs !== null
      ? Math.round((trainAtMs - arriveAtTarget) / 60_000)
      : null;
  const destinationDesc =
    target?.kind === "station"
      ? train && trainAtMs !== null && spareMin !== null && spareMin >= 0
        ? `기차 탑승역 · ${formatClock(trainAtMs)} 출발, ${spareMin}분 전 도착`
        : "기차 탑승역"
      : "귀가 목적지";

  // 결과 화면과 경로 상세가 같은 값을 쓰도록 한 번만 계산해요
  const routeView =
    venue && target && route && departAt !== null
      ? toTransitView(route, departAt, venue.name, target.name, {
          destinationDesc,
          crowdMin,
          origin: venue.location,
          destination: {
            latitude: target.latitude,
            longitude: target.longitude,
          },
        })
      : null;

  return {
    show,
    destination,
    venue,
    exit,
    route,
    train,
    trainStatus,
    target,
    plan,
    departAt,
    routeView,
    serverPlan,
    recommendation,
    analysis,
    station,
    transit,
  };
}
