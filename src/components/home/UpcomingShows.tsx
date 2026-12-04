import chevronRight from '../../assets/icons/ChevronRightIcon.svg'

import type { Show } from '../../types/show'
import ShowCard from './ShowCard'

type UpcomingShowsProps = {
  shows: Show[]
  // 불러오는 중 / 불러오기 실패 / 정상적으로 비어 있음을 구분해서 보여줘요
  loading?: boolean
  error?: boolean
  onRetry?: () => void
  onViewAll?: () => void
  onSelectShow?: (show: Show) => void
}

export default function UpcomingShows({
  shows,
  loading = false,
  error = false,
  onRetry,
  onViewAll,
  onSelectShow,
}: UpcomingShowsProps) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-title-m text-gray-900">다가오는 공연</h2>
        <button
          type="button"
          onClick={onViewAll}
          className="flex items-center gap-0.5 text-caption-m text-gray-600"
        >
          전체보기
          <img src={chevronRight} alt="" className="size-[14px]" />
        </button>
      </div>
      {error ? (
        <div className="flex items-center justify-between gap-3 rounded-input bg-gray-0 px-4 py-5">
          <p role="alert" className="text-caption-r text-gray-600">
            공연 정보를 불러오지 못했어요.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 text-caption-m text-green-600"
          >
            다시 시도
          </button>
        </div>
      ) : loading ? (
        <p role="status" className="py-6 text-center text-caption-r text-gray-600">
          공연 정보를 불러오고 있어요…
        </p>
      ) : shows.length === 0 ? (
        <p className="rounded-input bg-gray-0 px-4 py-6 text-center text-caption-r text-gray-600">
          예정된 공연이 아직 없어요.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shows.map((show, i) => (
            <li key={show.id}>
              <ShowCard
                show={show}
                tone={i % 2 === 0 ? 'pink' : 'green'}
                onClick={onSelectShow}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
