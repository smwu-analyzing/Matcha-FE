import { apiClient } from "./client";
import type { PlaceSearchParams, PlaceSearchResponse } from "./types";

// GET /places/search - 귀가 목적지 검색 (카카오 로컬 기반, 좌표 포함)
export async function searchPlaces(
  params: PlaceSearchParams,
): Promise<PlaceSearchResponse> {
  const { data } = await apiClient.get<PlaceSearchResponse>("/places/search", {
    params,
  });
  return data;
}
