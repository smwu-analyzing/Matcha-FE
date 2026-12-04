import { create } from "zustand";
import { INITIAL_TRAINS, RESULT } from "../constants/return";
import type { Destination, ReturnShow, Train } from "../types/return.ts";
import { toTimestamp } from "../utils/time";

type ReturnState = {
  // 고른 공연 회차. 공연을 고르기 전에는 null
  show: ReturnShow | null;
  trains: Train[];
  selectedTrainId: string | null;
  // 장소 검색 결과에서 고른 귀가 목적지
  destination: Destination | null;
  // 권장 퇴장 시각(공연 날짜 포함, timestamp ms). 귀가 계획 확정 전에는 null
  exitAt: number | null;
  setShow: (show: ReturnShow) => void;
  selectTrain: (id: string) => void;
  // 직접 추가한 기차는 바로 선택돼요
  addTrain: (train: Train) => void;
  setDestination: (destination: Destination | null) => void;
  confirmPlan: () => void;
};

export const useReturnStore = create<ReturnState>((set) => ({
  show: null,
  trains: INITIAL_TRAINS,
  selectedTrainId: INITIAL_TRAINS[0].id,
  destination: null,
  exitAt: null,
  // 다른 회차를 고르면 이전에 확정한 귀가 계획은 지워요
  setShow: (show) =>
    set((state) => ({
      show,
      exitAt:
        state.show?.kopisId === show.kopisId &&
        state.show.startAt === show.startAt
          ? state.exitAt
          : null,
    })),
  selectTrain: (id) => set({ selectedTrainId: id }),
  addTrain: (train) =>
    set((state) => ({
      trains: [...state.trains, train],
      selectedTrainId: train.id,
    })),
  setDestination: (destination) => set({ destination }),
  // TODO: 분석 API 연동 시 분석 결과의 권장 퇴장 시각으로 교체
  confirmPlan: () =>
    set((state) => {
      if (!state.show) return {};
      return {
        exitAt: toTimestamp(state.show.performanceDate, RESULT.exitTime),
      };
    }),
}));
