import { useState } from "react";
import type { ChangeEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toReturnShow, toShowCard } from "../../api/mappers";
import type { KopisPerformanceItem, PerformanceSearchBy } from "../../api/types";
import { Button, Chip, OptionCard, SearchInput } from "../../components/common";
import ShowCard from "../../components/home/ShowCard";
import { PageLayout } from "../../components/layout";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import {
  usePerformanceDetail,
  useSearchPerformances,
  useUpcomingShows,
} from "../../hooks/usePerformances";
import { useReturnStore } from "../../stores/returnStore";
import { cn } from "../../utils/cn";
import { describeDate, formatDateRange, formatTime } from "../../utils/show";

const SEARCH_BY_OPTIONS: { value: PerformanceSearchBy; label: string }[] = [
  { value: "performance", label: "공연명" },
  { value: "artist", label: "아티스트" },
];

function Notice({ children }: { children: string }) {
  return (
    <p className="rounded-input bg-gray-0 px-4 py-8 text-center text-caption-r text-gray-600">
      {children}
    </p>
  );
}

function ErrorNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-12">
      <p role="alert" className="text-caption-r text-gray-600">
        {message}
      </p>
      <Button size="md" variant="secondary" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}

// 02 공연 선택: 공연 찾기 → 날짜·회차 고르기
export default function ShowSelectPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const savedShow = useReturnStore((s) => s.show);
  const setShow = useReturnStore((s) => s.setShow);

  // 홈 카드에서 오면 ?kopis=ID로, 이미 고른 공연이 있으면 그 공연에서 시작해요
  const [initialKopisId] = useState<string | null>(
    () => params.get("kopis") ?? savedShow?.kopisId ?? null,
  );
  const [kopisId, setKopisId] = useState<string | null>(initialKopisId);
  // 저장된 날짜·회차는 같은 공연을 다시 열었을 때만 되살려요
  const restoreSaved =
    initialKopisId !== null && initialKopisId === savedShow?.kopisId;
  const [query, setQuery] = useState("");
  const [searchBy, setSearchBy] = useState<PerformanceSearchBy>("performance");
  const [pickedDate, setPickedDate] = useState<string | null>(
    restoreSaved ? (savedShow?.performanceDate ?? null) : null,
  );
  const [pickedSequence, setPickedSequence] = useState<number | null>(
    restoreSaved ? (savedShow?.sessionSequence ?? null) : null,
  );

  const debouncedQuery = useDebouncedValue(query);
  const keyword = query.trim();
  const upcoming = useUpcomingShows(5);
  const search = useSearchPerformances(debouncedQuery, searchBy);
  const detailQuery = usePerformanceDetail(kopisId);
  const detail = detailQuery.data;

  const handlePickShow = (item: KopisPerformanceItem) => {
    setKopisId(item.kopis_id);
    setPickedDate(null);
    setPickedSequence(null);
  };

  const handleBackToList = () => {
    setKopisId(null);
    setPickedDate(null);
    setPickedSequence(null);
  };

  // ---- 공연을 아직 안 골랐을 때: 검색 / 다가오는 공연 ----
  if (kopisId === null) {
    const isSearching = keyword !== "";
    const list = isSearching ? search : upcoming;
    const isWaiting =
      list.isPending || (isSearching && keyword !== debouncedQuery.trim());
    const items = isSearching
      ? (search.data?.items ?? [])
      : (upcoming.data ?? []);
    // 다음 페이지를 불러오다 실패해도 이미 받은 결과는 그대로 보여줘요
    const listError = isSearching ? search.isError && !search.data : upcoming.isError;
    const hasMore = isSearching && search.hasNextPage;

    return (
      <PageLayout
        title="공연 선택"
        bodyClassName="gap-[18px]"
        footer={
          <Button size="lg" disabled>
            귀가 설정하기
          </Button>
        }
      >
        <SearchInput
          large
          placeholder="공연명·아티스트 검색"
          value={query}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
        />
        <div className="flex gap-2">
          {SEARCH_BY_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              selected={searchBy === o.value}
              onClick={() => setSearchBy(o.value)}
            >
              {o.label}
            </Chip>
          ))}
        </div>

        <section className="flex flex-col gap-[10px]">
          <h2 className="text-title-s text-gray-900">
            {isSearching ? "검색 결과" : "다가오는 공연"}
          </h2>
          {listError ? (
            <ErrorNotice
              message={
                isSearching
                  ? "공연을 검색하지 못했어요."
                  : "공연 정보를 불러오지 못했어요."
              }
              onRetry={() => list.refetch()}
            />
          ) : isWaiting ? (
            <p role="status" className="py-12 text-center text-caption-r text-gray-600">
              {isSearching ? "검색하고 있어요…" : "공연 정보를 불러오고 있어요…"}
            </p>
          ) : items.length === 0 ? (
            <Notice>
              {hasMore
                ? "여기까지는 결과가 없어요. 더 찾아볼 수 있어요."
                : isSearching
                  ? "검색 결과가 없어요."
                  : "다가오는 공연이 아직 없어요."}
            </Notice>
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((item, i) => (
                <li key={item.kopis_id}>
                  <ShowCard
                    show={toShowCard(item)}
                    tone={i % 2 === 0 ? "pink" : "green"}
                    onClick={() => handlePickShow(item)}
                  />
                </li>
              ))}
            </ul>
          )}
          {hasMore && !isWaiting && (
            <div className="flex flex-col items-center gap-2">
              {search.isFetchNextPageError && (
                <p role="alert" className="text-caption-r text-gray-600">
                  다음 결과를 불러오지 못했어요.
                </p>
              )}
              <Button
                size="md"
                variant="secondary"
                disabled={search.isFetchingNextPage}
                onClick={() => search.fetchNextPage()}
              >
                {search.isFetchingNextPage ? "불러오는 중…" : "더 찾아보기"}
              </Button>
            </div>
          )}
          {isSearching && !listError && !isWaiting && (
            <p className="text-center text-caption-r text-gray-500">
              오늘부터 30일 안의 공연만 검색돼요.
              {search.data?.partial &&
                " 아티스트 검색은 일부 결과만 보일 수 있어요."}
            </p>
          )}
        </section>
      </PageLayout>
    );
  }

  // ---- 공연을 골랐을 때: 날짜·회차 ----
  const dates = detail
    ? [...detail.available_dates].sort((a, b) =>
        a.performance_date.localeCompare(b.performance_date),
      )
    : [];
  const date =
    dates.find((d) => d.performance_date === pickedDate) ?? dates[0] ?? null;
  // 시작 시각이 없는 회차는 맨 뒤로 보내요
  const sessions = date
    ? [...date.sessions].sort((a, b) =>
        (a.scheduled_start_at ?? "9").localeCompare(b.scheduled_start_at ?? "9"),
      )
    : [];
  // 시작 시각을 아는 회차만 고를 수 있어요. 고른 회차가 없으면 첫 회차로 봐요
  const selectable = sessions.filter((s) => s.scheduled_start_at !== null);
  const session =
    selectable.find((s) => s.sequence === pickedSequence) ??
    selectable[0] ??
    null;
  const dateInfo = date ? describeDate(date.performance_date) : null;

  const handleNext = () => {
    if (!detail || !date || !session || session.scheduled_start_at === null) {
      return;
    }
    setShow(
      toReturnShow(detail, date.performance_date, {
        ...session,
        scheduled_start_at: session.scheduled_start_at,
      }),
    );
    navigate("/return/setup");
  };

  return (
    <PageLayout
      title="공연 선택"
      bodyClassName="gap-[18px]"
      footer={
        <Button size="lg" disabled={!session} onClick={handleNext}>
          귀가 설정하기
        </Button>
      }
    >
      {detailQuery.isPending ? (
        <p role="status" className="py-12 text-center text-caption-r text-gray-600">
          공연 정보를 불러오고 있어요…
        </p>
      ) : !detail ? (
        <>
          <ErrorNotice
            message="공연 정보를 불러오지 못했어요."
            onRetry={() => detailQuery.refetch()}
          />
          <button
            type="button"
            onClick={handleBackToList}
            className="text-center text-caption-m text-green-600"
          >
            다른 공연 고르기
          </button>
        </>
      ) : (
        <>
          <div className="flex items-center gap-3 rounded-input bg-gray-0 p-[14px]">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="truncate text-body-m-bold text-gray-900">
                {detail.concert_name}
              </p>
              <p className="truncate text-caption-r text-gray-600">
                {formatDateRange(detail.start_date, detail.end_date)} ·{" "}
                {detail.venue_name}
              </p>
            </div>
            <button
              type="button"
              onClick={handleBackToList}
              className="shrink-0 text-caption-m text-green-600"
            >
              변경
            </button>
          </div>

          {dates.length === 0 ? (
            <Notice>선택할 수 있는 날짜·회차 정보가 없어요.</Notice>
          ) : (
            <>
              <section className="flex flex-col gap-[10px]">
                <h2 className="text-title-s text-gray-900">공연 날짜</h2>
                <div className="flex gap-2 overflow-x-auto">
                  {dates.map((d) => {
                    const info = describeDate(d.performance_date);
                    const isSelected = d.performance_date === date?.performance_date;
                    return (
                      <button
                        key={d.performance_date}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setPickedDate(d.performance_date);
                          setPickedSequence(null);
                        }}
                        className={cn(
                          "flex min-w-[72px] flex-1 flex-col items-center gap-0.5 rounded-button border-[1.5px] py-3 transition-colors",
                          isSelected
                            ? "border-green-600 bg-green-600"
                            : "border-pink-300 bg-gray-0",
                        )}
                      >
                        <span
                          className={cn(
                            "text-caption-m",
                            isSelected ? "text-green-100" : "text-gray-500",
                          )}
                        >
                          {info.day}
                        </span>
                        <span
                          className={cn(
                            "text-title-s",
                            isSelected ? "text-gray-0" : "text-gray-900",
                          )}
                        >
                          {info.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="flex flex-col gap-[10px]">
                <h2 className="text-title-s text-gray-900">
                  {dateInfo ? `${dateInfo.month}월 ${dateInfo.dayOfMonth}일 ` : ""}
                  공연{selectable.length > 0 ? ` ${selectable.length}회` : ""}
                </h2>
                {selectable.length === 0 && (
                  <Notice>
                    이 날짜는 공연 시작 시간이 아직 정해지지 않았어요.
                  </Notice>
                )}
                {/* 시각이 정해진 회차가 하나도 없으면 안내 문구만 보여줘요 */}
                {(selectable.length > 0 ? sessions : []).map((s) => {
                  const start = s.scheduled_start_at;
                  return (
                    <OptionCard
                      key={s.sequence}
                      name="session"
                      disabled={start === null}
                      checked={start !== null && session?.sequence === s.sequence}
                      onChange={() => setPickedSequence(s.sequence)}
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <p className="truncate text-body-m-bold text-gray-900">
                          {detail.concert_name}
                        </p>
                        <p className="text-caption-r text-gray-600">
                          {s.sequence}회차 ·{" "}
                          {start === null ? "시간 미정" : `${formatTime(start)} 시작`}{" "}
                          · {detail.venue_name}
                        </p>
                      </div>
                    </OptionCard>
                  );
                })}
              </section>
            </>
          )}
        </>
      )}
    </PageLayout>
  );
}
