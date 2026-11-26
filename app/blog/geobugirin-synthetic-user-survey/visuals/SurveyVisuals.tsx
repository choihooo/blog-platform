"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { RotateCcw } from "lucide-react";
import styles from "./survey-visuals.module.css";

type Row = { label: string; value: number; count?: number; median?: number };

const age: Row[] = [
  { label: "20대", value: 72.5, count: 1424, median: 75 },
  { label: "30대", value: 72.2, count: 1488, median: 75 },
  { label: "40대", value: 63.4, count: 1770, median: 65 },
  { label: "50대", value: 48.2, count: 2001, median: 40 },
  { label: "60대", value: 34.2, count: 1778, median: 30 },
  { label: "70대 이상", value: 25.3, count: 1539, median: 20 },
];

const occupation: Row[] = [
  { label: "IT/기술직", value: 75.6, count: 339 },
  { label: "경영진/관리자", value: 72.8, count: 128 },
  { label: "사무직", value: 70.7, count: 1136 },
  { label: "의료/보건", value: 66.1, count: 131 },
  { label: "교육", value: 64.8, count: 201 },
  { label: "영업/판매", value: 60.9, count: 510 },
  { label: "기타", value: 53.0, count: 3204 },
  { label: "요식업", value: 45.6, count: 197 },
  { label: "무직/구직", value: 41.7, count: 3871 },
  { label: "운송/물류", value: 38.3, count: 283 },
];

const gender: Row[] = [
  { label: "남성", value: 54.8 },
  { label: "여성", value: 49.0 },
];

const region: Row[] = [
  { label: "서울", value: 55.9 },
  { label: "경기", value: 53.4 },
  { label: "인천", value: 52.4 },
  { label: "대구", value: 51.9 },
  { label: "부산", value: 49.8 },
  { label: "충남", value: 49.3 },
  { label: "경남", value: 49.2 },
  { label: "경북", value: 47.5 },
  { label: "전북", value: 47.1 },
  { label: "전남", value: 43.0 },
];

type ChartKind = "age" | "occupation" | "gender" | "region";

const charts: Record<ChartKind, { title: string; rows: Row[]; description: string }> = {
  age: { title: "연령대별 평균 점수", rows: age, description: "20대부터 70대 이상까지 원문에 기록된 평균 점수입니다." },
  occupation: { title: "직업별 평균 점수", rows: occupation, description: "직업별 원문 평균 점수입니다. 직업과 연령을 교차 분석한 값은 아닙니다." },
  gender: { title: "성별 평균 점수", rows: gender, description: "남성과 여성 페르소나의 원문 평균 점수입니다." },
  region: { title: "지역별 평균 점수", rows: region, description: "원문에 제시된 열 지역의 평균 점수입니다. 서울 외 지역의 표본 수는 제공되지 않았습니다." },
};

function useEntered() {
  const ref = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setEntered(true);
        observer.disconnect();
      }
    }, { threshold: 0.25 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return { ref, entered, setEntered };
}

export function ScoreRange() {
  return <figure className={`not-prose ${styles.frame}`} aria-label="전체 점수 요약" aria-description="1만 건의 평균 51.9%, 중앙값 45%, 표준편차 22.2%, 최솟값 10%, 최댓값 85%. 원문에는 구간별 정확한 건수가 없어 분포 막대는 재구성하지 않았습니다.">
    <figcaption className={styles.heading}>1만 건의 점수 요약</figcaption>
    <div className={styles.stats}>
      <div><span>응답</span><strong>10,000건</strong></div>
      <div><span>평균</span><strong>51.9%</strong></div>
      <div><span>중앙값</span><strong>45%</strong></div>
      <div><span>표준편차</span><strong>22.2%</strong></div>
    </div>
    <div className={styles.range} role="img" aria-label="최솟값 10%, 중앙값 45%, 평균 51.9%, 최댓값 85%">
      <div className={styles.rangeTrack}>
        <span className={styles.rangeFill} />
        <span className={styles.medianMarker} />
        <span className={styles.meanMarker} />
      </div>
      <div className={styles.rangeLabels}><span>최솟값 10%</span><span>중앙값 45%</span><span>평균 51.9%</span><span>최댓값 85%</span></div>
    </div>
  </figure>;
}

export function SurveyBars({ kind }: { kind: ChartKind }) {
  const { title, rows, description } = charts[kind];
  const { ref, entered, setEntered } = useEntered();
  const [replay, setReplay] = useState(0);
  const highest = Math.max(...rows.map(row => row.value));

  return <figure className={`not-prose ${styles.frame}`} aria-label={title} aria-description={description}>
    <div className={styles.headingRow}>
      <figcaption className={styles.heading}>{title}</figcaption>
      <button type="button" className={styles.replay} onClick={() => { setEntered(true); setReplay(value => value + 1); }} aria-label={`${title} 다시 재생`}><RotateCcw size={14} aria-hidden="true" /> 다시 재생</button>
    </div>
    <div ref={ref}>
      <div key={replay} className={styles.chart} data-animate={entered} role="img" aria-label={rows.map(row => `${row.label} ${row.count === undefined ? "" : `${row.count.toLocaleString("ko-KR")}명, `}평균 ${row.value.toFixed(1)}%${row.median === undefined ? "" : `, 중앙값 ${row.median}%`}`).join(". ")}>
        {rows.map(row => <div className={styles.row} key={row.label}>
          <span className={styles.rowLabel}>{row.label}{row.count !== undefined && <span className={styles.rowMeta}>{row.count.toLocaleString("ko-KR")}명</span>}</span>
          <span className={styles.track}><span className={`${styles.bar} ${row.value === highest ? styles.primaryBar : styles.secondaryBar}`} style={{ "--ratio": row.value / 100 } as CSSProperties} /></span>
          <span className={styles.rowValue}>{row.value.toFixed(1)}%{row.median !== undefined && <span className={styles.rowMeta}>중앙 {row.median}%</span>}</span>
        </div>)}
      </div>
      <div className={styles.axis} aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
    </div>
  </figure>;
}

const examples = [
  { label: "전자제품 개발 기술자", detail: "20세 여성 · 울산", score: 75, reason: "오윤주 씨는 장시간 컴퓨터 앞에서 일하는 전자제품 개발 기술자로, 거북목 예방에 관심이 있을 가능성이 높습니다. 또한 데이터가 외부로 전송되지 않는 온디바이스 방식이 내향적인 성향의 페르소나에게 큰 장점으로 작용할 것입니다." },
  { label: "경리 사무원", detail: "35세 여성 · 대전", score: 75, reason: "황누리 씨는 장시간 PC를 사용하는 경리 사무원으로, 거북목에 대한 위험을 인지하고 있을 가능성이 높다. 온디바이스 방식의 보안성과 간단한 피드백 방식은 부담 없이 지속 사용할 수 있는 요소가 될 것이다." },
  { label: "전기 용접원", detail: "40세 남성 · 울산", score: 45, reason: "김정우 씨는 장시간 자세를 고정하는 작업을 하기 때문에 자세 관리에 관심이 있을 수 있으나, PC를 주업무 도구로 사용하지 않아 앱 사용 확률은 낮다. 다만 건강 관리에 대한 인식이 높다면 설치 후 꾸준히 사용할 가능성은 있다." },
  { label: "무직", detail: "62세 여성 · 대구", score: 30, reason: "조향순 씨는 PC 사용에 익숙하지 않을뿐더러, 거북목이나 자세 관리에 대한 인식이 낮아 이 서비스의 필요성을 잘 느끼지 못할 가능성이 높습니다. 복잡한 설정이나 기술적인 앱 사용은 부담스러워할 수 있습니다." },
];

export function PersonaResponses() {
  const [selected, setSelected] = useState(0);
  const example = examples[selected];

  return <figure className={`not-prose ${styles.frame}`} aria-label="페르소나별 모델 응답 예시" aria-description="원문에 수록된 네 페르소나의 모델 응답입니다. 버튼으로 각 응답을 선택할 수 있습니다. 실제 사용자의 말이 아닙니다.">
    <figcaption className={styles.heading}>페르소나별 모델 응답</figcaption>
    <div className={styles.choices} role="group" aria-label="페르소나 선택">
      {examples.map((item, index) => <button key={item.label} type="button" className={styles.choice} aria-pressed={selected === index} onClick={() => setSelected(index)}>{item.label}</button>)}
    </div>
    <div className={styles.response} aria-live="polite">
      <div className={styles.responseHeading}><span>{example.detail} · {example.label}</span><strong>{example.score}%</strong></div>
      <p>{example.reason}</p>
    </div>
  </figure>;
}
