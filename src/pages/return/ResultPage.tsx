import { Navigate, useNavigate } from "react-router-dom";
import { ApiError } from "../../api/client";
import { Button } from "../../components/common";
import { PageLayout } from "../../components/layout";
import { FactsList, RiskBadge, TimeCompare } from "../../components/result";
import { RESULT } from "../../constants/return";
import { useReturnPlan } from "../../hooks/useReturnPlan";
import { useReturnStore } from "../../stores/returnStore";
import { loadAlertSettings } from "../../utils/notification";
import { getNotificationRoute } from "../../utils/notificationRoute";
import { formatClock } from "../../utils/show";
import { fromMinutes, subtractMinutes, toMinutes } from "../../utils/time";
import { BOARDING_BUFFER_MIN } from "../../utils/trainPlan";

type Fact = { label: string; value: string; sub?: string };

// 04 귀가 분석 결과
export default function ResultPage() {
  const navigate = useNavigate();
  const confirmPlan = useReturnStore((s) => s.confirmPlan);
  const {
    show,
    destination,
    exit,
    route,
    train,
    trainStatus,
    target,
    plan,
    analysis,
    station,
    transit,
  } = useReturnPlan();
  const { exitAlert, timing } = loadAlertSettings();

  const isLoading =
    analysis.isLoading || station.isLoading || transit.isLoading;
  const transitFailed = transit.isError;
  const noRoute =
    transit.error instanceof ApiError &&
    transit.error.status === 422 &&
    transit.error.code !== "VALIDATION_ERROR";

  // 권장 퇴장 시각: 기차를 반영했으면 계산한 값, 아니면 AI 예상 퇴장 시각, 둘 다 없으면 임시 값
  const exitTime = plan
    ? formatClock(plan.recommendedExitAt)
    : (exit?.exitTime ?? RESULT.exitTime);
  const alertTime = subtractMinutes(exitTime, timing);

  // 분석 결과가 있으면 실제 값만 보여줘요 (임시 값을 섞으면 헷갈려요)
  const facts: Fact[] = (() => {
    if (!exit) return RESULT.facts;
    const list: Fact[] = [
      {
        label: "예상 종료 시각",
        value: exit.endMid,
        sub: `(${exit.endFrom}~${exit.endTo})`,
      },
    ];
    if (plan && train) {
      list.push({
        label: "막차 승차 시간",
        value: formatClock(plan.trainDepartAt),
        sub: `${train.number ? `${train.type} ${train.number}` : train.type} · ${train.from}`,
      });
    } else {
      // 기차가 없으면 경로의 첫 지하철 탑승 시각을 보여줘요 (막차 시각은 서버 API가 생기면 교체)
      const subwayIdx =
        route?.steps.findIndex((st) => st.mode === "subway") ?? -1;
      if (route && subwayIdx >= 0) {
        const beforeSec = route.steps
          .slice(0, subwayIdx)
          .reduce((sum, st) => sum + st.duration_sec, 0);
        list.push({
          label: "지하철 탑승 시간",
          value: formatClock(exit.exitAt + beforeSec * 1000),
          sub: "(권장 퇴장 시 기준)",
        });
      } else {
        list.push({
          label: "막차 승차 시간",
          value: "-",
          sub: "(기차를 등록하면 표시돼요)",
        });
      }
    }
    if (route) {
      const minutes = Math.round(route.total_duration_sec / 60);
      list.push({
        label:
          target?.kind === "station" ? "기차역까지 이동" : "목적지까지 이동",
        value: `${minutes}분`,
        sub: "(대중교통)",
      });
      if (!plan) {
        list.push({
          label: "도착 예상 시각",
          value: formatClock(exit.exitAt + route.total_duration_sec * 1000),
        });
      }
    }
    return list;
  })();

  const axis = (() => {
    if (!exit) return RESULT.axis;
    const lastTrain = plan ? formatClock(plan.trainDepartAt) : undefined;
    const times = [
      exitTime,
      exit.endFrom,
      exit.endTo,
      ...(lastTrain ? [lastTrain] : []),
    ];
    const minutes = times.map(toMinutes);
    return {
      start: fromMinutes(Math.min(...minutes) - 10),
      end: fromMinutes(Math.max(...minutes) + 10),
      exit: exitTime,
      lastTrain,
      endFrom: exit.endFrom,
      endTo: exit.endTo,
    };
  })();

  // 알림 설정을 시작하면 귀가 계획이 확정돼서 홈이 실시간 상태로 바뀌어요
  const handleSetAlert = () => {
    confirmPlan(plan?.recommendedExitAt ?? exit?.exitAt, plan?.trainDepartAt);
    navigate(getNotificationRoute());
  };

  if (!show || !destination) return <Navigate to="/show/select" replace />;

  const retry = () => {
    if (analysis.isError) void analysis.refetch();
    if (transit.isError) void transit.refetch();
  };

  // 하단 안내: 무엇을 기준으로 계산했는지, 왜 일부를 못 보여주는지
  const notice = (() => {
    if (!exit) {
      return analysis.isError
        ? "분석 정보를 불러오지 못해 예시 값으로 보여드려요."
        : "아직 분석을 지원하지 않는 공연이라 예시 값으로 보여드려요.";
    }
    if (plan && target) {
      return `기차 출발 ${BOARDING_BUFFER_MIN}분 전에 ${target.name}에 도착하는 것을 기준으로 계산했어요. 실시간 지연은 반영되지 않아요.`;
    }
    if (transitFailed) {
      return noRoute
        ? "이 목적지까지 대중교통 경로를 찾지 못했어요. 기차를 이용한다면 기차 정보를 등록해 주세요."
        : "이동 경로를 불러오지 못했어요.";
    }
    if (trainStatus === "unreadable")
      return "기차 날짜·시각을 읽지 못해 위험도를 계산하지 못했어요.";
    if (trainStatus === "past")
      return "공연 시작 후에 출발하는 기차를 등록해 주세요. 위험도를 계산하지 못했어요.";
    return "기차를 등록하면 도착 위험도를 계산해 드려요. 기차 없이는 막차 시간을 확인하지 못해요.";
  })();

  return (
    <PageLayout
      title="귀가 분석 결과"
      footer={
        <div className="flex gap-[10px]">
          <Button
            variant="secondary"
            size="lg"
            className="flex-1"
            onClick={() => navigate("/return/route")}
          >
            경로 상세
          </Button>
          <Button
            size="lg"
            className="flex-1"
            disabled={isLoading}
            onClick={handleSetAlert}
          >
            퇴장 알림 설정
          </Button>
        </div>
      }
    >
      <p className="whitespace-pre text-center text-caption-r text-gray-900">
        {`${show.venue}  →  ${target?.name ?? destination.name}`}
      </p>

      {isLoading ? (
        <p
          role="status"
          className="py-16 text-center text-body-m text-gray-600"
        >
          귀가 시간을 분석하고 있어요...
        </p>
      ) : (
        <>
          <section className="flex flex-col gap-1 rounded-card bg-green-600 p-5">
            <p className="text-caption-m text-green-100">권장 퇴장 시각</p>
            <p className="text-display-xl text-gray-0">{exitTime}</p>
            <p className="text-caption-r text-green-100">
              {exitAlert
                ? `공연 중 ${alertTime}에 알림을 보내드려요`
                : "퇴장 알림이 꺼져 있어요"}
            </p>
          </section>

          {/* 위험도는 기차 같은 기준 시각이 있을 때만 계산해요. 분석을 못 쓰는 공연은 예시 값이에요 */}
          {(plan || !exit) && (
            <section className="flex flex-col gap-[10px] rounded-input border-[1.5px] border-pink-300 bg-gray-0 p-4">
              <RiskBadge
                status={(plan?.risk ?? RESULT.risk).status}
                label={(plan?.risk ?? RESULT.risk).label}
                level={(plan?.risk ?? RESULT.risk).level}
              />
              <p className="text-body-m-bold text-gray-900">
                {(plan?.risk ?? RESULT.risk).message}
              </p>
            </section>
          )}

          <FactsList facts={facts} />
          <TimeCompare axis={axis} trainLabel={plan ? "기차" : "막차"} />

          <p className="text-center text-caption-r text-gray-500">
            {notice}
            {exit && !plan && transitFailed && !noRoute && (
              <button type="button" className="ml-1 underline" onClick={retry}>
                다시 시도
              </button>
            )}
            {!exit && analysis.isError && (
              <button type="button" className="ml-1 underline" onClick={retry}>
                다시 시도
              </button>
            )}
          </p>
        </>
      )}
    </PageLayout>
  );
}
