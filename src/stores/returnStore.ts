import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { INITIAL_TRAINS } from "../constants/return";
import type { Destination, ReturnShow, Train } from "../types/return.ts";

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

// 공연 시작 후 이 기간이 지나면 저장한 귀가 계획은 버려요 (시연용 가짜 시각을 쓸 때도 지워지지 않게 넉넉하게 잡았어요)
const EXPIRE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

const isExpired = (show: ReturnShow | null): boolean => {
  if (!show) return false;
  const startAt = new Date(show.startAt).getTime();
  return Number.isNaN(startAt) || Date.now() > startAt + EXPIRE_AFTER_MS;
};

export const useReturnStore = create<ReturnState>()(
  persist(
    (set) => ({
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
      // 퇴장 시각이 없으면(서버에 없는 공연 등) 임시 값을 만들지 않고 비워 둬요
      confirmPlan: (exitAt, trainAt) =>
        set((state) => {
          if (!state.show) return {};
          return { exitAt: exitAt ?? null, trainAt: trainAt ?? null };
        }),
    }),
    {
      // 새로고침해도 귀가 계획이 유지돼요
      name: "matcha:return-plan",
      // 저장 공간이 가득 차거나 막혀 있어도 화면 이동과 알림 예약이 멈추지 않게 해요
      storage: createJSONStorage(() => ({
        getItem: (key) => {
          try {
            return localStorage.getItem(key);
          } catch {
            return null;
          }
        },
        setItem: (key, value) => {
          try {
            localStorage.setItem(key, value);
          } catch {
            // 저장 실패는 무시해요 (이번 방문 동안은 메모리 상태를 써요)
          }
        },
        removeItem: (key) => {
          try {
            localStorage.removeItem(key);
          } catch {
            // 무시해요
          }
        },
      })),
      version: 1,
      partialize: (state) => ({
        show: state.show,
        trains: state.trains,
        selectedTrainId: state.selectedTrainId,
        destination: state.destination,
        exitAt: state.exitAt,
        trainAt: state.trainAt,
      }),
      // 저장된 값이 깨졌거나 지난 공연이면 처음 상태로 시작해요
      merge: (persisted, current) => {
        const saved = persisted as Partial<ReturnState> | undefined;
        if (
          !saved ||
          typeof saved !== "object" ||
          isExpired(saved.show ?? null)
        )
          return current;
        return {
          ...current,
          show: saved.show ?? null,
          trains: Array.isArray(saved.trains) ? saved.trains : current.trains,
          selectedTrainId:
            saved.selectedTrainId === undefined
              ? current.selectedTrainId
              : saved.selectedTrainId,
          destination: saved.destination ?? null,
          exitAt: typeof saved.exitAt === "number" ? saved.exitAt : null,
          trainAt: typeof saved.trainAt === "number" ? saved.trainAt : null,
        };
      },
    },
  ),
);
