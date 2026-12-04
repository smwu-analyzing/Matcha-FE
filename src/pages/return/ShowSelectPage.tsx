import { useState } from "react";
import type { ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toReturnShow } from "../../api/mappers";
import { Button, Chip, OptionCard, SearchInput } from "../../components/common";
import { PageLayout } from "../../components/layout";
import { useUpcomingPerformances } from "../../hooks/usePerformances";
import { useReturnStore } from "../../stores/returnStore";
import { cn } from "../../utils/cn";
import { describeDate, formatTime } from "../../utils/show";

// 02 공연 선택
export default function ShowSelectPage() {
  const navigate = useNavigate();
  const savedShow = useReturnStore((s) => s.show);
  const setShow = useReturnStore((s) => s.setShow);
  const { data, isPending, isError, refetch } = useUpcomingPerformances();

  const [query, setQuery] = useState("");
  // 사용자가 고른 값. 이미 고른 공연이 있으면 거기서 시작해요
  const [pickedArtist, setPickedArtist] = useState(savedShow?.artistName ?? null);
  const [pickedDate, setPickedDate] = useState(savedShow?.performanceDate ?? null);
  const [pickedId, setPickedId] = useState(savedShow?.performanceId ?? null);

  const performances = data ?? [];
  // 아티스트는 공연 목록에 나온 순서대로
  const artists = [...new Set(performances.map((p) => p.artist_name))];
  const artist =
    pickedArtist && artists.includes(pickedArtist) ? pickedArtist : (artists[0] ?? null);

  const ofArtist = performances.filter((p) => p.artist_name === artist);
  const dates = [...new Set(ofArtist.map((p) => p.performance_date))].sort();
  const date = pickedDate && dates.includes(pickedDate) ? pickedDate : (dates[0] ?? null);

  // 아티스트·날짜·검색어에 맞는 회차만 보여줘요
  const keyword = query.trim().toLowerCase();
  const visible = ofArtist.filter(
    (p) =>
      p.performance_date === date &&
      (keyword === "" || p.concert_name.toLowerCase().includes(keyword)),
  );
  // 고른 회차가 목록에서 사라졌으면 첫 회차로 보고, 목록이 비면 선택 없음
  const selected = visible.find((p) => p.id === pickedId) ?? visible[0] ?? null;

  // 아티스트를 바꾸면 그 아티스트의 첫 공연 날짜로 옮겨요
  const handleArtistChange = (next: string) => {
    setPickedArtist(next);
    setPickedDate(null);
    setPickedId(null);
  };

  const handleDateChange = (next: string) => {
    setPickedDate(next);
    setPickedId(null);
  };

  const handleNext = () => {
    if (!selected) return;
    setShow(toReturnShow(selected));
    navigate("/return/setup");
  };

  const dateInfo = date ? describeDate(date) : null;

  return (
    <PageLayout
      title="공연 선택"
      bodyClassName="gap-[18px]"
      footer={
        <Button size="lg" disabled={!selected} onClick={handleNext}>
          귀가 설정하기
        </Button>
      }
    >
      <SearchInput
        large
        placeholder="공연명 검색"
        value={query}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
      />

      {isPending ? (
        <p role="status" className="py-12 text-center text-caption-r text-gray-600">
          공연 정보를 불러오고 있어요…
        </p>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-12">
          <p role="alert" className="text-caption-r text-gray-600">
            공연 정보를 불러오지 못했어요.
          </p>
          <Button size="md" variant="secondary" onClick={() => refetch()}>
            다시 시도
          </Button>
        </div>
      ) : artists.length === 0 ? (
        <p className="rounded-input bg-gray-0 px-4 py-8 text-center text-caption-r text-gray-600">
          예정된 공연이 아직 없어요.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {artists.map((name) => (
              <Chip
                key={name}
                selected={artist === name}
                onClick={() => handleArtistChange(name)}
              >
                {name}
              </Chip>
            ))}
          </div>

          <section className="flex flex-col gap-[10px]">
            <h2 className="text-title-s text-gray-900">공연 날짜</h2>
            <div className="flex gap-2 overflow-x-auto">
              {dates.map((d) => {
                const info = describeDate(d);
                const isSelected = d === date;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleDateChange(d)}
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
              {dateInfo ? `${dateInfo.month}월 ${dateInfo.dayOfMonth}일 ` : ""}공연{" "}
              {visible.length}회
            </h2>
            {visible.length === 0 ? (
              <p className="rounded-input bg-gray-0 px-4 py-8 text-center text-caption-r text-gray-600">
                조건에 맞는 공연이 없어요.
              </p>
            ) : (
              visible.map((p, i) => (
                <OptionCard
                  key={p.id}
                  name="session"
                  checked={selected?.id === p.id}
                  onChange={() => setPickedId(p.id)}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="truncate text-body-m-bold text-gray-900">
                      {p.concert_name}
                    </p>
                    <p className="text-caption-r text-gray-600">
                      {p.show_sequence ?? i + 1}회차 ·{" "}
                      {formatTime(p.scheduled_start_at)} 시작 · {p.venue.name}
                    </p>
                  </div>
                </OptionCard>
              ))
            )}
          </section>
        </>
      )}

      <p className="flex justify-center gap-1 text-caption-r">
        <span className="text-gray-600">찾는 공연이 없나요?</span>
        {/* TODO: 제보 화면/폼 연결 */}
        <button type="button" className="text-caption-m text-green-600">
          공연 정보 제보하기
        </button>
      </p>
    </PageLayout>
  );
}
