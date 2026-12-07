import type { RiskStatus, Train } from "../types/return";
import { formatClock } from "./show";

const MIN = 60_000;

// 기차 출발 몇 분 전까지는 역에 도착해야 하는지
export const BOARDING_BUFFER_MIN = 10;
// 끝까지 관람했을 때 남는 여유(분) 기준: 이 이상이면 안전 / 주의
export const SAFE_SLACK_MIN = 30;
export const CAUTION_SLACK_MIN = 10;

const KST_OFFSET = "+09:00";
const pad = (n: number) => String(n).padStart(2, "0");

// 직접 입력한 기차의 날짜("12/05(토)")와 시각("23:40", "23시 40분")을 출발 시각(timestamp ms)으로 바꿔요
// 연도는 공연 날짜를 따라가고, 공연보다 한참 앞선 날짜면 다음 해로 봐요. 읽지 못하면 null
export function parseTrainDeparture(
  train: Pick<Train, "date" | "time">,
  performanceDate: string,
): number | null {
  const d = train.date.match(/(\d{1,2})\s*[/.\-월]\s*(\d{1,2})/);
  const t = train.time.match(/(\d{1,2})\s*[:시]\s*(\d{1,2})?/);
  if (!d || !t) return null;
  const month = Number(d[1]);
  const day = Number(d[2]);
  const hour = Number(t[1]);
  const minute = Number(t[2] ?? 0);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59) return null;

  const at = (year: number) =>
    Date.parse(`${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00${KST_OFFSET}`);
  const baseYear = Number(performanceDate.slice(0, 4));
  const performanceAt = Date.parse(`${performanceDate}T00:00:00${KST_OFFSET}`);
  let departAt = at(baseYear);
  if (Number.isNaN(departAt)) return null;
  // 12월 공연에 1월 기차를 등록한 경우처럼 해가 바뀌는 때
  if (departAt < performanceAt - 180 * 24 * 60 * MIN) departAt = at(baseYear + 1);
  return departAt;
}

export type TrainRisk = {
  status: RiskStatus;
  label: string;
  level: 1 | 2 | 3;
  message: string;
};

export type TrainPlan = {
  trainDepartAt: number;
  // 끝까지 관람하고 나갔을 때 목적지(역)에 도착하는 시각
  arriveAt: number;
  // 기차를 타려면 늦어도 이 시각에는 공연장을 나서야 해요
  latestExitAt: number;
  // 권장 퇴장 시각: 끝까지 봐도 되면 예상 퇴장 시각, 아니면 늦어도 나서야 하는 시각
  recommendedExitAt: number;
  // 끝까지 관람했을 때 남는 여유(분). 음수면 놓쳐요
  slackMin: number;
  risk: TrainRisk;
};

type PlanInput = {
  // 끝까지 관람했을 때의 예상 퇴장 시각 (timestamp ms)
  expectedExitAt: number;
  // 공연장에서 목적지까지 이동 시간(초)
  transitSec: number;
  trainDepartAt: number;
  showStartAt: number;
  bufferMin?: number;
};

// 등록한 기차 시각에 맞춰 권장 퇴장 시각과 위험도를 계산해요
export function planForTrain(input: PlanInput): TrainPlan {
  const { expectedExitAt, transitSec, trainDepartAt, showStartAt } = input;
  const buffer = input.bufferMin ?? BOARDING_BUFFER_MIN;
  const latestExitAt = trainDepartAt - buffer * MIN - transitSec * 1000;
  const slackMin = Math.floor((latestExitAt - expectedExitAt) / MIN);
  const recommendedExitAt = Math.min(expectedExitAt, latestExitAt);

  let risk: TrainRisk;
  if (latestExitAt < showStartAt) {
    risk = {
      status: "danger",
      label: "탑승 어려움",
      level: 3,
      message: "공연 시작 전에 출발해야 탈 수 있는 기차예요.",
    };
  } else if (slackMin >= SAFE_SLACK_MIN) {
    risk = {
      status: "safe",
      label: "위험도 낮음",
      level: 1,
      message: "끝까지 관람해도 기차 시간에 여유 있게 도착해요.",
    };
  } else if (slackMin >= CAUTION_SLACK_MIN) {
    risk = {
      status: "caution",
      label: "위험도 보통",
      level: 2,
      message: `끝까지 관람해도 탈 수 있지만 여유는 ${slackMin}분이에요.`,
    };
  } else if (slackMin >= 0) {
    risk = {
      status: "warn",
      label: "위험도 높음",
      level: 3,
      message: `끝까지 관람하면 기차 시간이 빠듯해요. 여유는 ${slackMin}분이에요.`,
    };
  } else {
    risk = {
      status: "warn",
      label: "위험도 높음",
      level: 3,
      message: `끝까지 관람하면 기차를 놓칠 수 있어요. ${formatClock(recommendedExitAt)}에는 나가야 해요.`,
    };
  }

  return {
    trainDepartAt,
    arriveAt: expectedExitAt + transitSec * 1000,
    latestExitAt,
    recommendedExitAt,
    slackMin,
    risk,
  };
}
