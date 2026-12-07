// 실제 지하철 노선 색. 목록에 없는 노선(경의중앙, 버스 등)은 회색이에요
const LINE_COLOR: Record<string, string> = {
  '1': '#0052A4',
  '2': '#00A84D',
  '3': '#EF7C1C',
  '4': '#00A5DE',
  '5': '#996CAC',
  '6': '#CD7C2F',
  '7': '#747F00',
  '8': '#E6186C',
  '9': '#BDB092',
  'GTX-A': '#9A6292',
  'GTX-B': '#B5006D',
  'GTX-C': '#E8802C',
}

export const DEFAULT_LINE_COLOR = '#9CA3AF'

// 지하철 이름에서 노선 키를 뽑아요. 예: "5호선" -> "5", "GTX-A" -> "GTX-A"
export function parseLineKey(name?: string): string | undefined {
  if (!name) return undefined
  const num = name.match(/(\d+)\s*호선/)?.[1]
  if (num) return num
  const gtx = name.match(/GTX[-\s]?([A-C])/i)?.[1]
  return gtx ? `GTX-${gtx.toUpperCase()}` : undefined
}

export function getLineColor(line?: string) {
  return (line && LINE_COLOR[line]) || DEFAULT_LINE_COLOR
}

// 호선 칩(글자 배경)과 막대에 쓰는 색
export function getLineStyle(line?: string) {
  const color = getLineColor(line)
  return { bar: { backgroundColor: color }, chip: { backgroundColor: color, color: '#FFFFFF' } }
}
