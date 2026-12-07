import { useNavigate } from "react-router-dom";
import { toTransitView } from "../../api/mappers";
import { Button } from "../../components/common";
import { PageLayout } from "../../components/layout";
import { RouteSummary, RouteTimeline } from "../../components/route";
import { ROUTE } from "../../constants/return";
import { useReturnPlan } from "../../hooks/useReturnPlan";
import { useReturnStore } from "../../stores/returnStore";
import { getNotificationRoute } from "../../utils/notificationRoute.ts";

export default function RouteDetailPage() {
  const navigate = useNavigate();
  const confirmPlan = useReturnStore((s) => s.confirmPlan);
  const { venue, exit, route, target, plan, analysis, station, transit } =
    useReturnPlan();

  // 출발 시각: 기차를 반영했으면 권장 퇴장 시각, 아니면 AI 예상 퇴장 시각
  const departAt = plan?.recommendedExitAt ?? exit?.exitAt ?? null;
  const view =
    venue && target && route && departAt !== null
      ? toTransitView(
          route,
          departAt,
          venue.name,
          target.name,
          target.kind === "station" ? "기차 탑승역" : "귀가 목적지",
        )
      : null;

  const isLoading = analysis.isLoading || station.isLoading || transit.isLoading;
  const isError = analysis.isError || transit.isError;

  // TODO: 막차 시각까지 확인되는 API가 생기면 안내 문구를 바꿔요 (디자인 확인 필요)
  const notice = view
    ? "현재 시각 기준 경로 후보예요. 막차 운행 여부와 실시간 지연은 확인되지 않았어요."
    : isError
      ? "경로를 불러오지 못해 예시 경로로 보여드려요."
      : transit.data
        ? "경로를 찾지 못해 예시 경로로 보여드려요."
        : "아직 경로 분석을 지원하지 않는 공연이라 예시 경로로 보여드려요.";

  const handleSetAlert = () => {
    confirmPlan(plan?.recommendedExitAt ?? exit?.exitAt, plan?.trainDepartAt);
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
                depart={view.depart}
                arrive={view.arrive}
                segments={view.segments}
              />
              <RouteTimeline steps={view.steps} />
            </>
          ) : (
            <>
              <RouteSummary
                totalMinutes={ROUTE.totalMinutes}
                crowdMinutes={ROUTE.crowdMinutes}
                depart={ROUTE.depart}
                arrive={ROUTE.arrive}
                segments={ROUTE.segments}
              />
              <RouteTimeline steps={ROUTE.steps} />
            </>
          )}
          <p className="text-center text-caption-r text-gray-600">
            {notice}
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
