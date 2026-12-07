// 백엔드 Swagger(/api/v1) 응답 형식 그대로의 타입이에요. 화면용 타입은 mappers.ts에서 바꿔요.

export type GeoPoint = {
  latitude: number;
  longitude: number;
};

// KOPIS 공연 요약 (다가오는 공연 / 공연 검색 결과). DB에 저장되지 않아요
export type KopisPerformanceItem = {
  kopis_id: string;
  concert_name: string;
  // YYYY-MM-DD
  start_date: string;
  end_date: string;
  venue_name: string;
  genre: string | null;
  status: string | null;
  poster_url: string | null;
};

// GET /performances/upcoming
export type UpcomingPerformanceResponse = {
  items: KopisPerformanceItem[];
  meta: {
    date_from: string;
    date_to: string;
    limit: number;
    source: string;
  };
};

export type PerformanceSearchBy = "performance" | "artist";
export type PerformanceSearchStatus = "upcoming" | "ongoing";

export type PerformanceSearchParams = {
  query: string;
  search_by?: PerformanceSearchBy;
  status?: PerformanceSearchStatus;
  page?: number;
  size?: number;
};

// GET /performances/search
export type PerformanceSearchResponse = {
  items: KopisPerformanceItem[];
  meta: {
    date_from: string;
    date_to: string;
    page: number;
    size: number;
    has_next: boolean;
    search_by: string;
    status: string;
    scanned_count: number;
    // 아티스트 검색은 일부 결과만 올 수 있어요
    partial: boolean;
  };
};

export type PerformanceSession = {
  // 회차 번호
  sequence: number;
  // 시간대 오프셋이 붙은 ISO 8601 (서버가 UTC "Z"로 줄 수도 있어요)
  // KOPIS에 시간 정보가 없는 날짜는 null이에요
  scheduled_start_at: string | null;
};

export type AvailableDate = {
  // YYYY-MM-DD
  performance_date: string;
  sessions: PerformanceSession[];
};

// GET /performances/kopis/{kopis_id}
export type KopisPerformanceDetail = KopisPerformanceItem & {
  artist_names: string[];
  runtime_min: number | null;
  schedule_text: string | null;
  available_dates: AvailableDate[];
};

export type PlaceItem = {
  id: string;
  name: string;
  category_name: string | null;
  phone: string | null;
  address: string | null;
  road_address: string | null;
  location: GeoPoint;
  place_url: string | null;
};

export type PlaceSearchResponse = {
  items: PlaceItem[];
  meta: {
    total_count: number;
    pageable_count: number;
    is_end: boolean;
    page: number;
    size: number;
  };
};

export type PlaceSearchParams = {
  query: string;
  page?: number;
  // 최대 15
  size?: number;
};

// 서비스 공통 에러 응답 (404/429/502/503/504 등)
export type ApiErrorBody = {
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

// 입력 검증 실패(422) 응답
export type ValidationErrorBody = {
  detail: { loc: (string | number)[]; msg: string; type: string }[];
};

// GET/PUT /notification-preferences/{installation_id}
export type NotificationPreferencesBody = {
  // 퇴장 알림 (advance_minutes 전에 알려줘요)
  exit_notification_enabled: boolean;
  // 막차 위험 알림 (앱의 '막차 위험 알림' 토글)
  last_train_risk_notification_enabled: boolean;
  // 5 / 10 / 20
  advance_minutes: number;
};

export type NotificationPreferences = NotificationPreferencesBody & {
  installation_id: string;
  created_at: string;
  updated_at: string;
};

// GET/PUT /push-installations/{installation_id}
export type PushInstallation = {
  installation_id: string;
  active: boolean;
  created_at: string;
  updated_at: string;
};

// POST /performances/{id}/notifications/exit - AI 예상 퇴장 시각 알림 예약
export type ExitNotificationBody = {
  installation_id: string;
  click_url?: string;
};

// POST /performances/{id}/notifications/last-train-risk - 막차 위험 알림 예약
export type LastTrainRiskNotificationBody = {
  installation_id: string;
  destination: { latitude: number; longitude: number; name: string };
  click_url?: string;
};

export type NotificationReservation = {
  notification_id: string;
  performance_id: number;
  installation_id: string;
  notification_type: "exit" | "last_train_risk";
  // 막차 위험 알림만: 위험이 없으면 false (예약을 만들지 않고 기존 예약도 취소돼요)
  scheduled?: boolean;
  reference_at: string;
  scheduled_at: string | null;
  status: string;
};

// ---- 공연 회차 분석 (서버에 확정된 공연 + AI 퇴장 예상) ----

export type VenueSummary = {
  id: number;
  name: string;
  address: string;
  location: GeoPoint;
  kopis_venue_id: string;
  // 공연장 기본 퇴장 소요 시간(분)
  default_exit_min: number;
};

// 서버가 AI에 넘기려고 저장한 공연 정보 (앱이 따로 보내지 않아도 돼요)
export type AiInput = {
  artist: string;
  tour_name: string;
  concert_type: "concert" | "fancon" | "fanmeeting";
  is_final_show: boolean;
};

// 서버 내부 공연 회차
export type RegisteredPerformance = {
  // 내부 공연 회차 식별자 (분석 API에서 써요)
  id: number;
  artist_name: string;
  concert_name: string;
  performance_type: string;
  // YYYY-MM-DD
  performance_date: string;
  scheduled_start_at: string;
  official_runtime_min: number | null;
  show_sequence: number;
  kopis_id: string;
  status: string;
  venue: VenueSummary;
  ai_input?: AiInput | null;
};

export type ExitEstimate = {
  // 공연 종료 예상 시각 (50 / 80 / 90 백분위)
  p50_end_time: string;
  p80_end_time: string;
  p90_end_time: string;
  // 공연장에 기본 퇴장 소요 시간이 없으면 null이에요
  default_exit_min: number | null;
  // 퇴장 예상 시각 (p90 종료 시각 + 공연장 기본 퇴장 소요 시간). 계산하지 못하면 null이에요
  estimated_exit_at: string | null;
  prediction_method: string;
  same_tour_history_exists: boolean;
  model_version: string;
  note: string | null;
};

export type RegisteredPerformanceDetail = RegisteredPerformance & {
  // AI 입력값이 없는 회차에서는 없을 수 있어요
  exit_estimate?: ExitEstimate | null;
};

// ---- 대중교통 경로 (GET /routes/public-transit) ----

export type PublicTransitParams = {
  origin_latitude: number;
  origin_longitude: number;
  destination_latitude: number;
  destination_longitude: number;
  // 표시명 (1~100자)
  origin_name?: string;
  destination_name?: string;
};

export type TransitStep = {
  // bus / subway / walk 등
  mode: string;
  guidance?: string | null;
  distance_m: number;
  duration_sec: number;
  stops?: { name: string }[];
  vehicles?: { name: string; type?: string | null }[];
  // 이 구간의 선 좌표 [위도, 경도]
  route_points?: number[][];
};

export type TransitRoute = {
  // bus / subway / bus_and_subway
  mode: string;
  total_distance_m: number;
  total_duration_sec: number;
  transfers: number;
  fare?: {
    value: number | null;
    minimum?: number | null;
    maximum?: number | null;
  } | null;
  steps: TransitStep[];
};

export type PublicTransitResponse = {
  provider: string;
  routes: TransitRoute[];
  landing_url?: string | null;
  // 출발 시각 기준 막차 가능 여부까지 확인했는지 (현재는 false)
  timetable_validated: boolean;
  note?: string | null;
};

// POST /exit-recommendations - 권장 퇴장 시각 + 막차 위험도
export type ExitRecommendationBody = {
  performance_id: number;
  destination: { latitude: number; longitude: number; name: string };
  // 기차를 타야 하면 출발 시각 (ISO 8601)
  train_departure_at?: string;
};

export type LastTrainInfo = {
  // available(P90 퇴장 기준 탑승 가능) / missed(못 탐) / unknown(확인 불가)
  status: string;
  // 문장이 아니라 코드예요. status가 unknown일 때만 와요
  // (BUS_ROUTE, TRANSIT_ROUTE_NOT_FOUND, LAST_TRAIN_NOT_FOUND, ODSAY_* ...)
  reason: string | null;
  boarding_station: string | null;
  station_arrival_at: string | null;
  last_departure_at: string | null;
};

export type ExitRecommendationStep = {
  mode: string;
  minutes: number;
  line_name: string | null;
  start_name: string | null;
  end_name: string | null;
  departure_time: string | null;
  arrival_time: string | null;
};

export type ExitRecommendation = {
  performance_id: number;
  destination: { latitude: number; longitude: number; name: string };
  train_departure_at: string | null;
  // safe(끝까지 관람) / caution(P80 종료 이후) / warn(P50 종료 이후) / danger(공연 중간에 퇴장) / unknown(막차 확인 불가)
  risk: string;
  // last_train(지하철 막차 때문) / train(기차 출발 때문) / null(unknown일 때)
  limited_by: string | null;
  latest_leave_at: string | null;
  recommended_exit_at: string | null;
  last_train: LastTrainInfo | null;
  route: ExitRecommendationStep[];
};
