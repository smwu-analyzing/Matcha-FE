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
  // 타려는 기차의 출발 시각(timestamp ms). 계산하지 못했으면 null
  trainAt: number | null;
  setShow: (show: ReturnShow) => void;
  // null이면 기차를 타지 않는 걸로 봐요
  selectTrain: (id: string | null) => void;
  // 직접 추가한 기차는 바로 선택돼요
  addTrain: (train: Train) => void;
  setDestination: (destination: Destination | null) => void;
  // 분석 결과의 권장 퇴장 시각(timestamp ms)을 넘기면 그 값으로 확정해요
  confirmPlan: (exitAt?: number, trainAt?: number) => void;
};

export const useReturnStore = create<ReturnState>((set) => ({
  show: null,
  trains: INITIAL_TRAINS,
  selectedTrainId: INITIAL_TRAINS[0].id,
  destination: null,
  exitAt: null,
  trainAt: null,
  // 다른 회차를 고르면 이전에 확정한 귀가 계획은 지워요
  setShow: (show) =>
    set((state) => ({
      show,
      exitAt:
        state.show?.kopisId === show.kopisId &&
        state.show.startAt === show.startAt
          ? state.exitAt
          : null,
      trainAt:
        state.show?.kopisId === show.kopisId &&
        state.show.startAt === show.startAt
          ? state.trainAt
          : null,
    })),
  selectTrain: (id) => set({ selectedTrainId: id }),
  addTrain: (train) =>
    set((state) => ({
      trains: [...state.trains, train],
      selectedTrainId: train.id,
    })),
  setDestination: (destination) => set({ destination }),
  // 분석 결과가 없으면(서버에 없는 공연 등) 임시 퇴장 시각으로 확정해요
  confirmPlan: (exitAt, trainAt) =>
    set((state) => {
      if (!state.show) return {};
      return {
        exitAt:
          exitAt ?? toTimestamp(state.show.performanceDate, RESULT.exitTime),
        trainAt: trainAt ?? null,
      };
    }),
}));
