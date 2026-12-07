import { useNavigate } from "react-router-dom";
import { Button } from "../../components/common";
import { PageLayout } from "../../components/layout";
import { RouteSummary, RouteTimeline } from "../../components/route";
import { useReturnPlan } from "../../hooks/useReturnPlan";
import { useReturnStore } from "../../stores/returnStore";
import { setReservationTarget } from "../../services/alertReservation";
import { requestReservationSync } from "../../services/notificationSync";
import { getNotificationRoute } from "../../utils/notificationRoute.ts";

export default function RouteDetailPage() {
  const navigate = useNavigate();
  const confirmPlan = useReturnStore((s) => s.confirmPlan);
  const {
    show,
    departAt,
    target,
    routeView: view,
    plan,
    serverPlan,
    recommendation,
    analysis,
    station,
    transit,
  } = useReturnPlan();

  // 추천 조회가 끝날 때까지 기다려요. 조회가 실패하면 직접 계산한 값으로 계속해요
  const isLoading =
    analysis.isLoading ||
    station.isLoading ||
    transit.isLoading ||
    recommendation.isLoading;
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
        <p
          role="status"
          className="py-16 text-center text-body-m text-gray-600"
        >
          귀가 경로를 찾고 있어요...
        </p>
      ) : (
        <>
          {view ? (
            <>
              <RouteSummary
                totalMinutes={view.totalMinutes}
                crowdMinutes={
                  view.crowdMinutes > 0 ? view.crowdMinutes : undefined
                }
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
