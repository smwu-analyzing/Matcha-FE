import { useQuery } from "@tanstack/react-query";
import { getPublicTransit } from "../api/routes";
import type { PublicTransitParams } from "../api/types";

// 대중교통 경로 후보. 좌표가 아직 없으면(null) 요청하지 않아요
export function usePublicTransit(params: PublicTransitParams | null) {
  return useQuery({
    queryKey: ["public-transit", params],
    queryFn: () => getPublicTransit(params as PublicTransitParams),
    enabled: params !== null,
    staleTime: 5 * 60_000,
  });
}
