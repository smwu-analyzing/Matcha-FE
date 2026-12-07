import { useEffect } from "react";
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
const AUTO_NEXT_MAX_PAGES = 5;

export function useSearchPerformances(
  query: string,
  searchBy: PerformanceSearchBy,
) {
  const keyword = query.trim();
  const result = useInfiniteQuery({
    queryKey: ["performances", "search", searchBy, keyword],
    queryFn: ({ pageParam }) =>
      searchPerformancesPage(keyword, searchBy, pageParam),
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
        pageCount: data.pages.length,
      };
    },
  });

  const { data, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } =
    result;
  useEffect(() => {
    if (!data || data.items.length > 0) return;
    if (!hasNextPage || isFetching || isFetchNextPageError) return;
    if (data.pageCount >= AUTO_NEXT_MAX_PAGES) return;
    void fetchNextPage();
  }, [data, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);

  return result;
}

// 공연 상세 (날짜·회차). kopisId가 없으면 요청하지 않아요
export function usePerformanceDetail(kopisId: string | null) {
  return useQuery({
    queryKey: ["performances", "detail", kopisId],
    queryFn: () => getPerformanceDetail(kopisId as string),
    enabled: kopisId !== null,
  });
}
