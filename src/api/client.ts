import axios from "axios";
import type { ApiErrorBody, ValidationErrorBody } from "./types";

const API_PREFIX = "/api/v1";

// 백엔드 주소. 서버 주소만 넣어도, 끝에 /api/v1까지 넣어도 같게 동작해요.
// 비워 두면 같은 도메인의 /api/v1을 써요 (개발 서버 프록시나 Vercel rewrites용)
export function resolveBaseUrl(raw: string | undefined): string {
  const origin = (raw ?? "").trim().replace(/\/+$/, "").replace(/\/api\/v1$/, "");
  return `${origin}${API_PREFIX}`;
}

const BASE_URL = resolveBaseUrl(import.meta.env.VITE_API_BASE_URL);

export class ApiError extends Error {
  // HTTP 상태 코드. 네트워크 오류나 시간 초과는 0
  status: number;
  // 서버의 에러 코드. 네트워크 오류는 NETWORK_ERROR, 시간 초과는 TIMEOUT
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10_000,
});

// 어떤 형식의 에러 응답이 와도 화면에서는 ApiError 하나만 다루게 해요
apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error)) throw error;

    if (error.code === "ECONNABORTED") {
      throw new ApiError(0, "TIMEOUT", "응답 시간이 초과됐어요.");
    }
    const response = error.response;
    if (!response) {
      throw new ApiError(0, "NETWORK_ERROR", "서버에 연결하지 못했어요.");
    }

    const body = response.data as Partial<ApiErrorBody & ValidationErrorBody>;
    if (typeof body?.code === "string") {
      throw new ApiError(
        response.status,
        body.code,
        body.message ?? "요청을 처리하지 못했어요.",
      );
    }
    if (Array.isArray(body?.detail)) {
      throw new ApiError(
        response.status,
        "VALIDATION_ERROR",
        body.detail[0]?.msg ?? "입력값이 올바르지 않아요.",
      );
    }
    throw new ApiError(
      response.status,
      "UNKNOWN",
      "요청을 처리하지 못했어요.",
    );
  },
);
