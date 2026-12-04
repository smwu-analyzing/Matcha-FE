import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  getPerformanceDetail,
  getUpcomingPerformances,
  searchPerformancesPage,
} from "../api/performances";
import type { KopisPerformanceItem, PerformanceSearchBy } from "../api/types";

// 다가오는 공연 (홈은 3건, 공연 선택은 5건까지)
export function useUpcomingShows(limit = 3) {
  return useQuery({
    queryKey: ["performances", "upcoming", limit],
    queryFn: () => getUpcomingPerformances(limit),
  });
}

// 공연 검색. 검색어가 비어 있으면 요청하지 않아요.
// 다음 페이지가 있으면 fetchNextPage로 이어서 불러오고, 페이지를 합칠 때 KOPIS ID 중복을 없애요
export function useSearchPerformances(query: string, searchBy: PerformanceSearchBy) {
  const keyword = query.trim();
  return useInfiniteQuery({
    queryKey: ["performances", "search", searchBy, keyword],
    queryFn: ({ pageParam }) => searchPerformancesPage(keyword, searchBy, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
    enabled: keyword !== "",
    select: (data) => {
      const merged = new Map<string, KopisPerformanceItem>();
      for (const page of data.pages) {
        for (const item of page.items) {
          if (!merged.has(item.kopis_id)) merged.set(item.kopis_id, item);
        }
      }
      return {
        items: [...merged.values()],
        partial: data.pages.some((p) => p.partial),
      };
    },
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
