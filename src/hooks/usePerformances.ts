import { useQuery } from "@tanstack/react-query";
import { getPerformances } from "../api/performances";
import { todayKst } from "../utils/show";

// 공연 선택 화면: 오늘 이후의 예정된 공연 회차 전체
export function useUpcomingPerformances() {
  const dateFrom = todayKst();
  return useQuery({
    queryKey: ["performances", { status: "scheduled", dateFrom }],
    queryFn: () => getPerformances({ status: "scheduled", date_from: dateFrom }),
  });
}
