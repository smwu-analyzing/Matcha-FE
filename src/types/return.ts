export type ReturnShow = {
  // 백엔드 공연 회차 id
  performanceId: number;
  title: string;
  artistName: string;
  // 예: 12/05(토) 18:00
  date: string;
  // 출발지(공연장) 이름과 좌표
  venue: string;
  venueLocation: { latitude: number; longitude: number };
  // 공연 시작 시각 (ISO 8601)
  startAt: string;
  // 공연 날짜 (YYYY-MM-DD)
  performanceDate: string;
};

// 귀가 목적지 (장소 검색 결과에서 고른 한 곳)
export type Destination = {
  placeId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
};

export type Train = {
  id: string;
  // KTX / SRT / ITX-새마을 / 무궁화호
  type: string;
  number?: string;
  from: string;
  to: string;
  // 예: 12/05(토)
  date: string;
  // 예: 23:40
  time: string;
};

export type RiskStatus = "safe" | "caution" | "warn" | "danger";

export type RouteSegment = {
  type: "crowd" | "walk" | "subway" | "transfer";
  // 막대 길이 비율
  flex: number;
  // 지하철일 때 호선
  line?: "2" | "4";
};

export type RouteStep = {
  time: string;
  title: string;
  desc: string;
  kind: "start" | "board" | "end";
  line?: "2" | "4";
};
