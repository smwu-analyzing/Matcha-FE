import type { PlaceItem } from "../../api/types";

type PlaceResultListProps = {
  places: PlaceItem[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onSelect: (place: PlaceItem) => void;
};

// 귀가 목적지 검색 결과 (로딩 / 오류 / 결과 없음 / 목록)
export default function PlaceResultList({
  places,
  loading,
  error,
  onRetry,
  onSelect,
}: PlaceResultListProps) {
  if (error) {
    return (
      <div className="flex items-center justify-between gap-3 px-[18px] py-4">
        <p role="alert" className="text-caption-r text-gray-600">
          목적지를 검색하지 못했어요.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 text-caption-m text-green-600"
        >
          다시 시도
        </button>
      </div>
    );
  }
  if (loading) {
    return (
      <p role="status" className="px-[18px] py-4 text-caption-r text-gray-600">
        검색하고 있어요…
      </p>
    );
  }
  if (places.length === 0) {
    return (
      <p className="px-[18px] py-4 text-caption-r text-gray-600">
        검색 결과가 없어요.
      </p>
    );
  }
  return (
    <ul className="max-h-[260px] divide-y divide-gray-200 overflow-y-auto">
      {places.map((place) => (
        <li key={place.id}>
          <button
            type="button"
            onClick={() => onSelect(place)}
            className="flex w-full flex-col gap-0.5 px-[18px] py-3 text-left"
          >
            <span className="truncate text-body-m-bold text-gray-900">
              {place.name}
            </span>
            <span className="truncate text-caption-r text-gray-600">
              {place.road_address || place.address}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
