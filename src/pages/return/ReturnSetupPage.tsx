import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toDestination } from "../../api/mappers";
import plusIcon from "../../assets/icons/Plus.svg";
import { Button, Chip, Icon, Toast, Toggle } from "../../components/common";
import { PageLayout } from "../../components/layout";
import { TIMING_OPTIONS } from "../../components/notification";
import {
  PlaceResultList,
  SelectedShowCard,
  TrainSummary,
} from "../../components/return";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { usePlaceSearch } from "../../hooks/usePlaceSearch";
import { useToast } from "../../hooks/useToast";
import { useReturnStore } from "../../stores/returnStore";
import { loadAlertSettings, saveAlertSettings } from "../../utils/notification";
import type { AlertSettings } from "../../utils/notification";

const DESTINATION_REQUIRED_MESSAGE = "귀가 목적지를 입력해 주세요";
const DESTINATION_PICK_MESSAGE = "검색 결과에서 귀가 목적지를 선택해 주세요";

// 03 귀가 설정
export default function ReturnSetupPage() {
  const navigate = useNavigate();
  const { show, trains, selectedTrainId, selectTrain, destination, setDestination } =
    useReturnStore();
  const selectedTrain = trains.find((t) => t.id === selectedTrainId);
  const { message, show: showToast } = useToast();

  // 입력창에 보이는 글자. 장소를 고르면 그 장소 이름이 들어가요
  const [text, setText] = useState(destination?.name ?? "");
  const debouncedText = useDebouncedValue(text);
  // 이미 고른 장소가 있으면 다시 검색하지 않아요
  const search = usePlaceSearch(destination ? "" : debouncedText);
  const showResults = !destination && text.trim() !== "";
  const isSearching = text.trim() !== debouncedText.trim() || search.isFetching;

  const handleTextChange = (value: string) => {
    setText(value);
    // 글자를 고치면 이전에 고른 장소는 해제돼요
    if (destination) setDestination(null);
  };

  // 알림 화면(06-A/06-C)과 같은 저장된 설정을 읽고 갱신해요
  const [alerts, setAlerts] = useState<AlertSettings>(loadAlertSettings);

  const updateAlerts = (next: Partial<AlertSettings>) => {
    setAlerts((prev) => ({ ...prev, ...next }));
    saveAlertSettings(next);
  };

  const handleAnalyze = () => {
    if (!destination) {
      showToast(
        text.trim() ? DESTINATION_PICK_MESSAGE : DESTINATION_REQUIRED_MESSAGE,
      );
      return;
    }
    navigate("/return/result");
  };

  if (!show) return <Navigate to="/show/select" replace />;

  return (
    <>
      <PageLayout
        title="귀가 설정"
        bodyClassName="gap-4"
        footer={
          <Button size="lg" onClick={handleAnalyze}>
            귀가 분석하기
          </Button>
        }
      >
        <SelectedShowCard
          show={show}
          onChange={() => navigate("/show/select")}
        />

        <div className="flex flex-col divide-y divide-gray-200 rounded-3xl bg-gray-0">
          <div className="flex items-center gap-3 px-[18px] py-4">
            <span className="size-3 shrink-0 rounded-full border-[3px] border-green-600 bg-gray-0" />
            <span className="text-caption-r text-gray-500">출발</span>
            <p className="text-body-l text-gray-900">{show.venue}</p>
          </div>
          <label className="flex items-center gap-3 px-[18px] py-4">
            <span className="size-3 shrink-0 rounded-full bg-pink-500" />
            <span className="text-caption-r text-gray-500">도착</span>
            <input
              type="text"
              value={text}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder="귀가 목적지 검색"
              className="min-w-0 flex-1 bg-transparent text-body-l text-gray-900 outline-none placeholder:text-gray-500"
            />
          </label>
          {showResults && (
            <PlaceResultList
              places={search.data?.items ?? []}
              loading={isSearching && !search.isError}
              error={search.isError}
              onRetry={() => search.refetch()}
              onSelect={(place) => {
                const next = toDestination(place);
                setDestination(next);
                setText(next.name);
              }}
            />
          )}
        </div>

        <section className="flex flex-col gap-[10px]">
          <h2 className="text-title-s text-gray-900">고정 이동수단</h2>
          {selectedTrain && (
            <>
              <div className="flex items-center gap-3 rounded-input border-[1.5px] border-pink-300 bg-gray-0 p-[14px]">
                <TrainSummary train={selectedTrain} active />
              </div>
              {/* TODO: 디자인 확인 필요 (기차를 타지 않는 경우) */}
              <button
                type="button"
                onClick={() => selectTrain(null)}
                className="self-end text-caption-r text-gray-600 underline"
              >
                기차 안 타요
              </button>
            </>
          )}
          {!selectedTrain && (
            <p className="text-caption-r text-gray-600">
              기차를 타지 않으면 위험도 없이 도착 예상 시각만 알려드려요.
            </p>
          )}
          <button
            type="button"
            onClick={() => navigate("/return/train")}
            className="flex items-center justify-center gap-1 rounded-cta border-[1.5px] border-green-700 bg-green-50 py-[15px] text-body-m-bold text-gray-900"
          >
            <Icon src={plusIcon} className="size-4" />
            기차 정보 추가하기
          </button>
        </section>

        <section className="flex flex-col gap-[14px] rounded-3xl bg-gray-0 p-[18px]">
          <div className="flex items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="text-body-m-bold text-gray-900">퇴장 알림 받기</p>
              <p className="text-caption-r text-gray-600">
                권장 퇴장 시각 전에 알려드려요
              </p>
            </div>
            <Toggle
              checked={alerts.exitAlert}
              onChange={(checked) => updateAlerts({ exitAlert: checked })}
              aria-label="퇴장 알림 받기"
            />
          </div>
          <div className="flex items-center gap-2">
            <p className="text-caption-m text-gray-600">알림 시점</p>
            {TIMING_OPTIONS.map((minute) => (
              <Chip
                key={minute}
                selected={alerts.timing === minute}
                disabled={!alerts.exitAlert}
                onClick={() => updateAlerts({ timing: minute })}
              >
                {minute}분 전
              </Chip>
            ))}
          </div>
        </section>

        <p className="text-center text-caption-r text-gray-600">
          알림을 꺼도 귀가 분석은 그대로 이용할 수 있어요.
        </p>
      </PageLayout>

      <Toast message={message} className="bottom-[120px]" />
    </>
  );
}
