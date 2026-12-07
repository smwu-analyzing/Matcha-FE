import { useQuery } from "@tanstack/react-query";
import { fetchExitAnalysis } from "../api/analysis";
import type { ReturnShow } from "../types/return";

// 고른 회차의 AI 퇴장 예상. 공연을 고르기 전(null)에는 요청하지 않아요
export function useExitAnalysis(show: ReturnShow | null) {
  return useQuery({
    queryKey: ["analysis", show?.kopisId, show?.startAt],
    queryFn: () => fetchExitAnalysis(show as ReturnShow),
    enabled: show !== null,
    staleTime: 5 * 60_000,
  });
}
