import { cn } from '../../utils/cn'
import type { RouteSegment } from '../../types/return'
import { getLineStyle } from './lineStyle'

type RouteSummaryProps = {
  totalMinutes: number
  // 퇴장 혼잡이 따로 포함될 때만 넘겨요
  crowdMinutes?: number
  depart: string
  arrive: string
  segments: RouteSegment[]
}

const segmentClass = (s: RouteSegment) => {
  switch (s.type) {
    case 'crowd':
      return 'bg-pink-200'
    case 'walk':
      return 'bg-pink-400'
    case 'subway':
      return ''
    case 'bus':
      return 'bg-green-100'
    case 'transfer':
      return 'border-[1.5px] border-gray-700 bg-gray-0'
  }
}

// 막대에 나온 종류만 범례에 보여줘요
const LEGEND: { type: RouteSegment['type']; label: string; dot: string }[] = [
  { type: 'crowd', label: '퇴장 혼잡', dot: 'bg-pink-200' },
  { type: 'walk', label: '도보', dot: 'bg-pink-400' },
  { type: 'subway', label: '지하철', dot: 'bg-gray-400' },
  { type: 'bus', label: '버스', dot: 'bg-green-100' },
  { type: 'transfer', label: '환승', dot: 'border-[1.5px] border-gray-700 bg-gray-0' },
]

export default function RouteSummary({ totalMinutes, crowdMinutes, depart, arrive, segments }: RouteSummaryProps) {
  return (
    <section className="flex flex-col gap-[10px] rounded-[28px] bg-gray-0 p-5">
      <div className="flex items-end gap-2">
        <p className="text-title-2xl text-gray-900">총 {totalMinutes}분</p>
        {crowdMinutes !== undefined && (
          <p className="text-caption-r text-gray-600">퇴장 혼잡 {crowdMinutes}분 포함</p>
        )}
      </div>
      <p className="whitespace-pre text-body-m-bold text-green-700">{`${depart} 퇴장  →  ${arrive} 도착`}</p>
      <div className="flex gap-0.5">
        {segments.map((s, i) => (
          <span
            key={i}
            className={cn('h-3 rounded-[5px]', segmentClass(s))}
            style={{
              flex: `${s.flex} 0 0`,
              ...(s.type === 'subway' ? getLineStyle(s.line).bar : {}),
            }}
          />
        ))}
      </div>
      <ul className="flex gap-3">
        {LEGEND.filter(({ type }) => segments.some((s) => s.type === type)).map(({ label, dot }) => (
          <li key={label} className="flex items-center gap-1">
            <span className={cn('size-2 rounded-full', dot)} />
            <span className="text-micro text-gray-600">{label}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
