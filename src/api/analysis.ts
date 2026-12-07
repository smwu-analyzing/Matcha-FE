import type { ReturnShow } from "../types/return";
import { ApiError, apiClient } from "./client";
import type {
  ExitEstimate,
  ExitRecommendation,
  ExitRecommendationBody,
  RegisteredPerformance,
  RegisteredPerformanceDetail,
  VenueSummary,
} from "./types";

// POST /performances/resolve - 고른 KOPIS 회차를 서버 내부 회차로 확정(없으면 등록)해요
// 지원하는 아티스트가 아니면 422, KOPIS에 없으면 404예요
export async function resolvePerformance(
  show: Pick<ReturnShow, "kopisId" | "startAt">,
): Promise<RegisteredPerformance> {
  const { data } = await apiClient.post<RegisteredPerformance>(
    "/performances/resolve",
    { kopis_id: show.kopisId, scheduled_start_at: show.startAt },
    // KOPIS를 거쳐서 조금 더 오래 걸릴 수 있어요
    { timeout: 20_000 },
  );
  return data;
}

// GET /performances/{id} - 확정된 회차의 AI 퇴장 예상(exit_estimate)을 받아요
export async function getRegisteredPerformance(
  performanceId: number,
): Promise<RegisteredPerformanceDetail> {
  const { data } = await apiClient.get<RegisteredPerformanceDetail>(
    `/performances/${performanceId}`,
  );
  return data;
}

export type ExitAnalysis = {
  performanceId: number;
  estimate: ExitEstimate;
  // 귀가 경로의 출발지로 쓰는 공연장 (좌표 포함)
  venue: VenueSummary;
};

// 분석을 지원하지 않는 공연(미지원 아티스트, KOPIS에 없음, AI 예측 불가)인지
// 입력값 검증 오류(앱 문제)는 지원 불가가 아니라 오류로 다뤄요
function isUnsupported(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 404 || error.status === 422) &&
    error.code !== "VALIDATION_ERROR"
  );
}

// 고른 회차의 AI 퇴장 예상. 분석을 지원하지 않는 공연이면 null,
// 네트워크·서버 오류는 에러로 던져서 다시 시도할 수 있게 해요
export async function fetchExitAnalysis(
  show: Pick<ReturnShow, "kopisId" | "startAt">,
): Promise<ExitAnalysis | null> {
  try {
    const registered = await resolvePerformance(show);
    const detail = await getRegisteredPerformance(registered.id);
    const estimate = detail.exit_estimate;
    // 종료 시각 예측이 없으면 보여줄 값이 없어서 분석을 지원하지 않는 것과 같게 다뤄요
    if (!estimate?.p50_end_time || !estimate.p90_end_time) return null;
    return {
      performanceId: registered.id,
      estimate,
      venue: registered.venue,
    };
  } catch (error) {
    if (isUnsupported(error)) return null;
    throw error;
  }
}

// POST /exit-recommendations - AI 퇴장 예상과 지하철 막차 시간표를 비교한 권장 퇴장 시각
// 계산할 수 없으면(404/422) null이에요. 그 밖의 오류는 던져요
export async function fetchExitRecommendation(
  body: ExitRecommendationBody,
): Promise<ExitRecommendation | null> {
  try {
    const { data } = await apiClient.post<ExitRecommendation>(
      "/exit-recommendations",
      body,
      { timeout: 20_000 },
    );
    return data;
  } catch (error) {
    if (isUnsupported(error)) return null;
    throw error;
  }
}
