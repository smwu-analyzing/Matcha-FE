import { useQuery } from "@tanstack/react-query";
import {
  getPerformanceDetail,
  getUpcomingPerformances,
  searchPerformances,
} from "../api/performances";
import type { PerformanceSearchBy } from "../api/types";

// 다가오는 공연 (홈은 3건, 공연 선택은 5건까지)
export function useUpcomingShows(limit = 3) {
  return useQuery({
    queryKey: ["performances", "upcoming", limit],
    queryFn: () => getUpcomingPerformances(limit),
  });
}

// 공연 검색. 검색어가 비어 있으면 요청하지 않아요
export function useSearchPerformances(query: string, searchBy: PerformanceSearchBy) {
  const keyword = query.trim();
  return useQuery({
    queryKey: ["performances", "search", searchBy, keyword],
    queryFn: () => searchPerformances(keyword, searchBy),
    enabled: keyword !== "",
  });
}

// 공연 상세 (날짜·회차). kopisId가 없으면 요청하지 않아요
export function usePerformanceDetail(kopisId: string | null) {
  return useQuery({
    queryKey: ["performances", "detail", kopisId],
    queryFn: () => getPerformanceDetail(kopisId as string),
    enabled: kopisId !== null,
  });
}
