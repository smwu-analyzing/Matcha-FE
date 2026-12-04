import { create } from "zustand";
import { INITIAL_TRAINS, RESULT } from "../constants/return";
import type { Destination, ReturnShow, Train } from "../types/return.ts";
import { toTimestamp } from "../utils/time";

type ReturnState = {
  show: ReturnShow | null;
  trains: Train[];
  selectedTrainId: string | null;
  destination: Destination | null;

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
  setShow: (show) =>
    set((state) => ({
      show,
      exitAt:
        state.show?.performanceId === show.performanceId ? state.exitAt : null,
    })),
  selectTrain: (id) => set({ selectedTrainId: id }),
  addTrain: (train) =>
    set((state) => ({
      trains: [...state.trains, train],
      selectedTrainId: train.id,
    })),
  setDestination: (destination) => set({ destination }),
  confirmPlan: () =>
    set((state) => {
      if (!state.show) return {};
      return {
        exitAt: toTimestamp(state.show.performanceDate, RESULT.exitTime),
      };
    }),
}));
