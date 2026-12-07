import { apiClient } from "./client";
import type { PublicTransitParams, PublicTransitResponse } from "./types";

// GET /routes/public-transit - 출발지·목적지 좌표로 대중교통 경로 후보를 받아요
// 현재 시각 기준 후보이고, 출발 시각 기준 막차 가능 여부는 보장하지 않아요
export async function getPublicTransit(
  params: PublicTransitParams,
): Promise<PublicTransitResponse> {
  const { data } = await apiClient.get<PublicTransitResponse>(
    "/routes/public-transit",
    { params, timeout: 15_000 },
  );
  return data;
}
