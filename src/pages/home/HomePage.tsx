import { useNavigate } from "react-router-dom";
import { Button, SearchInput } from "../../components/common";
import {
  EmptyHeroCard,
  HeroCard,
  HomeHeader,
  UpcomingShows,
} from "../../components/home";
import { RESULT } from "../../constants/return";
import { getStatus } from "../../constants/status";
import { useReturnPercent } from "../../hooks/useReturnPercent";
import { useReturnStore } from "../../stores/returnStore";
import { toReturnShow, toShowCard } from "../../api/mappers";
import { useUpcomingPerformances } from "../../hooks/usePerformances";
import type { Show } from "../../types/show";
import {
  getNotificationState,
  isNotificationOn,
} from "../../utils/notification";

type HomePageProps = {
  percent?: number | null;
};

export default function HomePage({ percent: percentOverride }: HomePageProps) {
  const navigate = useNavigate();
  const show = useReturnStore((s) => s.show);
  const {
    data: performances,
    isPending: isShowsPending,
    isError: isShowsError,
    refetch: refetchShows,
  } = useUpcomingPerformances();
  const setShow = useReturnStore((s) => s.setShow);
  const upcomingShows = (performances ?? []).slice(0, 3).map(toShowCard);

  const handleSelectShow = (card: Show) => {
    const performance = performances?.find((p) => p.id === card.id);
    if (!performance) return;
    setShow(toReturnShow(performance));
    navigate("/return/setup");
  };

  const livePercent = useReturnPercent();
  const percent = percentOverride !== undefined ? percentOverride : livePercent;
  const status = percent === null ? null : getStatus(percent);

  const handleBellClick = () => {
    if (getNotificationState() === "default") {
      navigate("/notification/permission");
    } else if (isNotificationOn()) {
      navigate("/notification/settings");
    } else {
      navigate("/notification/off");
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[393px] flex-col gap-4 px-5 pb-10 pt-2">
      <HomeHeader onNotificationClick={handleBellClick} />
      <SearchInput large placeholder="아티스트·공연 검색" />

      {percent === null ? (
        <EmptyHeroCard />
      ) : (
        <>
          <HeroCard
            showTitle={show?.title ?? ""}
            percent={percent}
            recommendedExit={RESULT.exitTime}
            lastTrain={RESULT.axis.lastTrain}
          />
          {status !== "danger" && (
            <Button
              variant={status === "safe" ? "primary" : "soft"}
              size="lg"
              className={
                status === "caution"
                  ? "bg-pink-100"
                  : status === "warn"
                    ? "bg-pink-200"
                    : undefined
              }
              onClick={() => navigate("/return/route")}
            >
              지금 퇴장하고 귀가 경로 보기
            </Button>
          )}
        </>
      )}

      <UpcomingShows
        shows={upcomingShows}
        loading={isShowsPending}
        error={isShowsError}
        onRetry={() => refetchShows()}
        onViewAll={() => navigate("/show/select")}
        onSelectShow={handleSelectShow}
      />
    </main>
  );
}