import { apiClient } from "./client";
import type {
  KopisPerformanceDetail,
  KopisPerformanceItem,
  PerformanceSearchBy,
  PerformanceSearchResponse,
  UpcomingPerformanceResponse,
} from "./types";

// GET /performances/upcoming - KOPIS 기준 다가오는 공연 (limit 3~5)
export async function getUpcomingPerformances(
  limit = 3,
): Promise<KopisPerformanceItem[]> {
  const { data } = await apiClient.get<UpcomingPerformanceResponse>(
    "/performances/upcoming",
    { params: { limit } },
  );
  return data.items;
}

export type PerformanceSearchPage = {
  items: KopisPerformanceItem[];
  page: number;
  // 다음 페이지가 더 있는지 (예정·공연중 중 하나라도 더 있으면 true)
  hasNext: boolean;
  // 서버가 일부 결과만 돌려줬는지 (아티스트 검색은 일부만 올 수 있어요)
  partial: boolean;
};

// GET /performances/search - 고른 기준(공연명/아티스트)으로 한 페이지를 검색해요
// 예정 + 공연중 결과를 합치고 KOPIS ID로 중복을 없애요
export async function searchPerformancesPage(
  query: string,
  searchBy: PerformanceSearchBy,
  page = 1,
): Promise<PerformanceSearchPage> {
  const responses = await Promise.all(
    (["ongoing", "upcoming"] as const).map((status) =>
      apiClient.get<PerformanceSearchResponse>("/performances/search", {
        params: { query, search_by: searchBy, status, page, size: 20 },
      }),
    ),
  );
  const merged = new Map<string, KopisPerformanceItem>();
  for (const { data } of responses) {
    for (const item of data.items) {
      if (!merged.has(item.kopis_id)) merged.set(item.kopis_id, item);
    }
  }
  return {
    items: [...merged.values()].sort((a, b) =>
      a.start_date.localeCompare(b.start_date),
    ),
    page,
    hasNext: responses.some(({ data }) => data.meta?.has_next === true),
    partial: responses.some(({ data }) => data.meta?.partial === true),
  };
}

// GET /performances/kopis/{kopis_id} - 공연 상세 + 선택 가능한 날짜·회차
export async function getPerformanceDetail(
  kopisId: string,
): Promise<KopisPerformanceDetail> {
  const { data } = await apiClient.get<KopisPerformanceDetail>(
    `/performances/kopis/${encodeURIComponent(kopisId)}`,
  );
  return data;
}
