export type ReturnShow = {
  // KOPIS 공연 식별자
  kopisId: string;
  title: string;
  // 출연 아티스트 (여러 명이면 쉼표로 이어요)
  artistName: string;
  // 예: 12/05(토) 18:00
  date: string;
  // 출발지(공연장) 이름
  venue: string;
  // 고른 회차 번호와 시작 시각(ISO 8601)
  sessionSequence: number;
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
  type: "crowd" | "walk" | "subway" | "bus" | "transfer";
  // 막대 길이 비율
  flex: number;
  // 지하철일 때 호선 번호 (색을 정해요. 2·4호선 외에는 기본 색)
  line?: string;
};

export type RouteStep = {
  time: string;
  title: string;
  desc: string;
  kind: "start" | "board" | "end";
  // 지하철 호선 번호 (색을 정해요. 2·4호선 외에는 기본 색)
  line?: string;
  // 칩에 보이는 글자 (예: 2호선, 402). 없으면 `${line}호선`
  lineLabel?: string;
};
