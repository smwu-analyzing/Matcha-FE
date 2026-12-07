import { useQuery } from "@tanstack/react-query";
import { searchPlaces } from "../api/places";

const PAGE_SIZE = 10;

// 목적지 검색. query가 비어 있으면 요청하지 않아요
export function usePlaceSearch(query: string) {
  const keyword = query.trim();
  return useQuery({
    queryKey: ["places", keyword],
    queryFn: () => searchPlaces({ query: keyword, size: PAGE_SIZE }),
    enabled: keyword !== "",
    staleTime: 5 * 60_000,
  });
}
