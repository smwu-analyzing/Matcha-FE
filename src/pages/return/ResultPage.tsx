import { Navigate, useNavigate } from "react-router-dom";
import { ApiError } from "../../api/client";
import { Button } from "../../components/common";
import { PageLayout } from "../../components/layout";
import { FactsList, RiskBadge, TimeCompare } from "../../components/result";
import { useReturnPlan } from "../../hooks/useReturnPlan";
import { useReturnStore } from "../../stores/returnStore";
import { loadAlertSettings } from "../../utils/notification";
import { setReservationTarget } from "../../services/alertReservation";
import { requestReservationSync } from "../../services/notificationSync";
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
    departAt,
    routeView,
    serverPlan,
    recommendation,
    analysis,
    station,
    transit,
  } = useReturnPlan();
  const { exitAlert, timing } = loadAlertSettings();

  const isLoading =
    analysis.isLoading ||
    station.isLoading ||
    transit.isLoading ||
    recommendation.isLoading;
  const transitFailed = transit.isError;
  const noRoute =
    transit.error instanceof ApiError &&
    transit.error.status === 422 &&
    transit.error.code !== "VALIDATION_ERROR";

  // 권장 퇴장 시각: 기차를 반영했으면 계산한 값, 아니면 AI 예상 퇴장 시각, 둘 다 없으면 임시 값
  // 서버가 계산한 값이 있으면 그걸 우선 쓰고, 없으면 직접 계산한 값을 써요
  const recommendedExitMs =
    serverPlan?.recommendedExitAt ?? plan?.recommendedExitAt ?? null;
  // 분석을 쓸 수 없으면 예시 값을 섞지 않고 알 수 없음으로 보여줘요
  const exitTime =
    recommendedExitMs !== null
      ? formatClock(recommendedExitMs)
      : (exit?.exitTime ?? null);
  const risk = serverPlan?.risk ?? plan?.risk ?? null;
  const alertTime = exitTime ? subtractMinutes(exitTime, timing) : null;

  // 분석 결과가 있으면 실제 값만 보여줘요 (임시 값을 섞으면 헷갈려요)
  const facts: Fact[] = (() => {
    if (!exit) return [];
    const list: Fact[] = [
      {
        label: "예상 종료 시각",
        value: exit.endMid,
        sub: `(${exit.endFrom}~${exit.endTo})`,
      },
    ];
    // 기차를 타면 "기차 탑승 시간", 안 타면 "막차 탑승 시간"을 보여줘요
    if (plan && train) {
      // 등록한 기차의 출발 시각
      list.push({
        label: "기차 탑승 시간",
        value: formatClock(plan.trainDepartAt),
        sub: `${train.number ? `${train.type} ${train.number}` : train.type} · ${train.from}`,
      });
    } else if (serverPlan?.lastTrainAt != null) {
      // 서버가 지하철 막차를 확인한 경우
      list.push({
        label: "막차 탑승 시간",
        value: formatClock(serverPlan.lastTrainAt),
        sub: serverPlan.boardingStation ?? undefined,
      });
    } else if (routeView?.boardAt != null) {
      // 막차는 모르지만 경로에 지하철이 있으면 예상 탑승 시각을 보여줘요 (막차가 아니라서 이름을 구분해요)
      list.push({
        label: "지하철 탑승 시간",
        value: formatClock(routeView.boardAt),
        sub: "(예상)",
      });
    } else {
      list.push({
        label: "막차 탑승 시간",
        value: "알 수 없음",
      });
    }
    if (route) {
      const minutes = Math.round(route.total_duration_sec / 60);
      list.push({
        label:
          target?.kind === "station" ? "기차역까지 이동" : "목적지까지 이동",
        value: `${minutes}분`,
        sub: "(대중교통)",
      });
      if (!plan && routeView) {
        // 경로 상세와 같은 출발 시각·퇴장 혼잡 시간으로 계산한 값이에요
        list.push({
          label: "도착 예상 시각",
          value: formatClock(routeView.arriveAt),
        });
      }
    }
    return list;
  })();

  const axis = (() => {
    if (!exit || !exitTime) return null;
    const lastTrain = plan
      ? formatClock(plan.trainDepartAt)
      : serverPlan?.lastTrainAt != null
        ? formatClock(serverPlan.lastTrainAt)
        : undefined;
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
    const performanceId = analysis.data?.performanceId;
    if (departAt !== null) {
      // 화면에 보이는 값과 같은 시각만 저장해요
      confirmPlan(
        departAt,
        plan?.trainDepartAt ?? serverPlan?.lastTrainAt ?? undefined,
      );
      // 서버에 알림을 예약해요. 알림 권한이 아직 없으면 허용한 뒤 설정이 저장될 때 예약돼요
      setReservationTarget(
        performanceId !== undefined && target && show
          ? {
              performanceId,
              showStartAt: show.startAt,
              destination: {
                latitude: target.latitude,
                longitude: target.longitude,
                name: target.name.slice(0, 100),
              },
            }
          : null,
      );
    } else {
      // 퇴장 시각을 알 수 없으면 이전에 확정한 계획과 예약을 풀어요 (화면과 저장 상태를 맞춰요)
      confirmPlan(undefined, undefined);
      setReservationTarget(null);
    }
    requestReservationSync();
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
        ? "분석 정보를 불러오지 못했어요."
        : "아직 분석을 지원하지 않는 공연이에요.";
    }
    if (!risk && serverPlan?.reason)
      return `막차를 확인하지 못했어요. ${serverPlan.reason}`;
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
            {exitTime ? (
              <>
                <p className="text-display-xl text-gray-0">{exitTime}</p>
                <p className="text-caption-r text-green-100">
                  {exitAlert
                    ? `공연 중 ${alertTime}에 알림을 보내드려요`
                    : "퇴장 알림이 꺼져 있어요"}
                </p>
              </>
            ) : (
              <p className="py-3 text-title-2xl text-gray-0">알 수 없음</p>
            )}
          </section>

          {/* 위험도: 계산했으면 보여주고, 막차를 확인하지 못했으면 알 수 없음으로 보여줘요 */}
          {exit &&
            (risk ? (
              <section className="flex flex-col gap-[10px] rounded-input border-[1.5px] border-pink-300 bg-gray-0 p-4">
                <RiskBadge
                  status={risk.status}
                  label={risk.label}
                  level={risk.level}
                />
                <p className="text-body-m-bold text-gray-900">{risk.message}</p>
              </section>
            ) : (
              <section className="flex items-center justify-between rounded-input border-[1.5px] border-gray-200 bg-gray-0 px-4 py-[14px]">
                <p className="text-body-m text-gray-600">위험도</p>
                <p className="text-title-s text-gray-900">알 수 없음</p>
              </section>
            ))}

          {facts.length > 0 && <FactsList facts={facts} />}
          {axis && (
            <TimeCompare axis={axis} trainLabel={plan ? "기차" : "막차"} />
          )}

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
