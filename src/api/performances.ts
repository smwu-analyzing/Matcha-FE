import { apiClient } from "./client";
import type {
  PerformanceItem,
  PerformanceListParams,
  PerformanceListResponse,
} from "./types";

// GET /performances - 등록된 공연 회차 목록 (공연일·시작 시각 순)
export async function getPerformances(
  params: PerformanceListParams = {},
): Promise<PerformanceItem[]> {
  const { data } = await apiClient.get<PerformanceListResponse>(
    "/performances",
    { params },
  );
  return data.items;
}

// GET /performances/{performance_id} - 공연 회차 상세
export async function getPerformance(id: number): Promise<PerformanceItem> {
  const { data } = await apiClient.get<PerformanceItem>(`/performances/${id}`);
  return data;
}
