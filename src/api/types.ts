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
