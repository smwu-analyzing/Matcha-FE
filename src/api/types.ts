// 백엔드 Swagger(/api/v1) 응답 형식 그대로의 타입이에요. 화면용 타입은 mappers.ts에서 바꿔요.

export type GeoPoint = {
  latitude: number;
  longitude: number;
};

// 공연 응답에 포함된 공연장 요약
export type VenueSummary = {
  id: number;
  name: string;
  address: string;
  location: GeoPoint;
  kopis_venue_id: string | null;
  // 기본 퇴장 소요시간(분)
  default_exit_min: number | null;
};

export type PerformanceItem = {
  id: number;
  artist_name: string;
  concert_name: string;
  performance_type: string;
  // YYYY-MM-DD
  performance_date: string;
  // 시간대 오프셋이 붙은 ISO 8601
  scheduled_start_at: string;
  official_runtime_min: number | null;
  show_sequence: number | null;
  kopis_id: string | null;
  // 예: scheduled, cancelled
  status: string;
  venue: VenueSummary;
};

export type PerformanceListResponse = {
  items: PerformanceItem[];
};

export type PerformanceListParams = {
  // 아티스트명 부분 일치
  artist_name?: string;
  // YYYY-MM-DD (포함)
  date_from?: string;
  date_to?: string;
  status?: string;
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
  size?: number;
};

// 서비스 공통 에러 응답 (502/503/504/404/429 등)
export type ApiErrorBody = {
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

// 입력 검증 실패(422) 응답
export type ValidationErrorBody = {
  detail: { loc: (string | number)[]; msg: string; type: string }[];
};
