import { useQuery } from "@tanstack/react-query";
import { fetchExitRecommendation } from "../api/analysis";
import type { ExitRecommendationBody } from "../api/types";

// 권장 퇴장 시각·막차 위험도. body가 없으면 요청하지 않아요
// 서버가 외부 교통 API(호출 한도 있음)를 쓰니, 같은 조건은 다시 요청하지 않고 실패해도 자동 재시도하지 않아요
export function useExitRecommendation(body: ExitRecommendationBody | null) {
  return useQuery({
    queryKey: ["exit-recommendation", body],
    queryFn: () => fetchExitRecommendation(body as ExitRecommendationBody),
    enabled: body !== null,
    staleTime: 30 * 60 * 1000,
    retry: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
  });
}
