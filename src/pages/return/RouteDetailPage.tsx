import { useNavigate } from "react-router-dom";
import { toTransitView } from "../../api/mappers";
import { Button } from "../../components/common";
import { PageLayout } from "../../components/layout";
import { RouteSummary, RouteTimeline } from "../../components/route";
import { useReturnPlan } from "../../hooks/useReturnPlan";
import { useReturnStore } from "../../stores/returnStore";
import { getNotificationRoute } from "../../utils/notificationRoute.ts";
import { formatClock } from "../../utils/show";

export default function RouteDetailPage() {
  const navigate = useNavigate();
  const confirmPlan = useReturnStore((s) => s.confirmPlan);
  const { venue, exit, route, train, target, plan, serverPlan, analysis, station, transit } =
    useReturnPlan();

  // 출발 시각: 서버가 계산한 권장 퇴장 시각이 있으면 그걸 쓰고, 없으면 직접 계산한 값을 써요
  // 서버 값은 '자리에서 일어나는 시각'이라 공연장을 빠져나오는 시간(퇴장 혼잡)을 따로 더해요
  const serverExitAt = serverPlan?.recommendedExitAt ?? null;
  const departAt = serverExitAt ?? plan?.recommendedExitAt ?? exit?.exitAt ?? null;
  const crowdMin = serverExitAt !== null ? (venue?.default_exit_min ?? exit?.crowdMinutes ?? 0) : 0;

  // 기차를 타면 역에 도착한 뒤 탑승까지 남는 시간을 안내해요
  const arriveAtTarget =
    departAt !== null && route ? departAt + (crowdMin * 60 + route.total_duration_sec) * 1000 : null;
  const trainDepartAt = plan?.trainDepartAt ?? null;
  const spareMin =
    arriveAtTarget !== null && trainDepartAt !== null
      ? Math.round((trainDepartAt - arriveAtTarget) / 60_000)
      : null;
  const destinationDesc =
    target?.kind === "station"
      ? train && spareMin !== null && spareMin >= 0
        ? `기차 탑승역 · ${formatClock(trainDepartAt as number)} 출발, ${spareMin}분 전 도착`
        : "기차 탑승역"
      : "귀가 목적지";

  const view =
    venue && target && route && departAt !== null
      ? toTransitView(route, departAt, venue.name, target.name, {
          destinationDesc,
          crowdMin,
          origin: venue.location,
          destination: { latitude: target.latitude, longitude: target.longitude },
        })
      : null;

  const isLoading = analysis.isLoading || station.isLoading || transit.isLoading;
  const isError = analysis.isError || transit.isError;

  // TODO: 막차 시각까지 확인되는 API가 생기면 안내 문구를 바꿔요 (디자인 확인 필요)
  const notice = view
    ? "현재 시각 기준 경로 후보예요. 막차 운행 여부와 실시간 지연은 확인되지 않았어요."
    : isError
      ? "경로를 불러오지 못했어요."
      : transit.data
        ? "이 목적지까지 대중교통 경로를 찾지 못했어요."
        : "아직 경로 분석을 지원하지 않는 공연이에요.";

  const handleSetAlert = () => {
    confirmPlan(serverExitAt ?? plan?.recommendedExitAt ?? exit?.exitAt, plan?.trainDepartAt);
    navigate(getNotificationRoute());
  };

  const retry = () => {
    if (analysis.isError) void analysis.refetch();
    if (transit.isError) void transit.refetch();
  };

  return (
    <PageLayout
      title="귀가 경로 상세"
      bodyClassName="gap-4"
      footer={
        <Button size="lg" disabled={isLoading} onClick={handleSetAlert}>
          알림 설정하고 관람하기
        </Button>
      }
    >
      {isLoading ? (
        <p role="status" className="py-16 text-center text-body-m text-gray-600">
          귀가 경로를 찾고 있어요...
        </p>
      ) : (
        <>
          {view ? (
            <>
              <RouteSummary
                totalMinutes={view.totalMinutes}
                crowdMinutes={view.crowdMinutes > 0 ? view.crowdMinutes : undefined}
                depart={view.depart}
                arrive={view.arrive}
                segments={view.segments}
              />
              <RouteTimeline steps={view.steps} />
            </>
          ) : (
            // 경로를 구하지 못하면 예시 값을 섞지 않고 알 수 없음으로 보여줘요
            <section className="flex flex-col items-center gap-1 rounded-[28px] bg-gray-0 px-5 py-10">
              <p className="text-title-l text-gray-900">경로를 알 수 없어요</p>
              <p className="text-caption-r text-gray-500">{notice}</p>
            </section>
          )}
          <p className="text-center text-caption-r text-gray-600">
            {view && notice}
            {!view && isError && (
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
