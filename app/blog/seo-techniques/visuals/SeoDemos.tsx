'use client';

import { useState } from 'react';
import { Frame, Restart } from '../../ai-chat-ux/visuals/ChatDemos';
import chat from '../../ai-chat-ux/visuals/chat.module.css';
import styles from './seo.module.css';

/* 모든 데모는 메디수달의 규칙을 단순하게 옮긴 설명용 시뮬레이션입니다. 실제 사이트나 검색엔진을 호출하지 않습니다. */

type Tone = 'done' | 'error' | 'active';

/* 1. 크롤러가 주소 하나를 만났을 때 ----------------------------------------------------------- */

type Visit = { label: string; path: string; steps: { name: string; tone: Tone; text: string; skip?: boolean }[]; verdict: string };

const VISITS: Visit[] = [
  {
    label: '모집 중 공고', path: '/jobs/{모집 중 공고 ID}', verdict: '색인 후보가 됩니다. 순위는 그다음 문제예요.',
    steps: [
      { name: 'robots.txt', tone: 'done', text: '/jobs는 막지 않았어요. 들어갑니다.' },
      { name: '응답', tone: 'done', text: '200 OK' },
      { name: '메타 태그', tone: 'done', text: 'robots 태그 없음, canonical은 자기 자신' },
      { name: '결과', tone: 'done', text: '색인 대상' },
    ],
  },
  {
    label: '마감된 공고', path: '/jobs/{마감 공고 ID}', verdict: '페이지는 남아 있어 사용자는 볼 수 있지만, 검색 결과에서는 빠집니다.',
    steps: [
      { name: 'robots.txt', tone: 'done', text: '/jobs는 막지 않았어요. 들어갑니다.' },
      { name: '응답', tone: 'done', text: '200 OK' },
      { name: '메타 태그', tone: 'error', text: '<meta name="robots" content="noindex, nofollow">' },
      { name: '결과', tone: 'error', text: '색인하지 않음' },
    ],
  },
  {
    label: '목록 2쪽', path: '/jobs?page=2', verdict: '쿼리 없는 /jobs 하나로 합쳐집니다. 공고 자체는 사이트맵으로 찾게 합니다.',
    steps: [
      { name: 'robots.txt', tone: 'done', text: '/jobs는 막지 않았어요. 들어갑니다.' },
      { name: '응답', tone: 'done', text: '200 OK' },
      { name: '메타 태그', tone: 'active', text: 'canonical → /jobs' },
      { name: '결과', tone: 'active', text: '대표 주소(/jobs)로 합침' },
    ],
  },
  {
    label: '내 정보', path: '/me', verdict: '페이지 안의 noindex는 읽히지 않습니다. 다른 곳에서 링크되면 주소만 검색에 남을 수 있어요.',
    steps: [
      { name: 'robots.txt', tone: 'error', text: 'Disallow: /me — 들어가지 않습니다.' },
      { name: '응답', tone: 'error', text: '요청하지 않음', skip: true },
      { name: '메타 태그', tone: 'error', text: 'noindex가 있지만 읽지 못함', skip: true },
      { name: '결과', tone: 'active', text: '크롤링 안 함 (색인 제외는 보장되지 않음)' },
    ],
  },
  {
    label: '없는 공고', path: '/jobs/{없는 ID}', verdict: '없는 페이지는 404로 답해야 색인에서 빠지고 다시 덜 찾아옵니다.',
    steps: [
      { name: 'robots.txt', tone: 'done', text: '/jobs는 막지 않았어요. 들어갑니다.' },
      { name: '응답', tone: 'error', text: '404 Not Found' },
      { name: '메타 태그', tone: 'error', text: 'noindex ("공고를 찾을 수 없어요")' },
      { name: '결과', tone: 'error', text: '색인에서 제외' },
    ],
  },
];

export function CrawlerDemo() {
  const [index, setIndex] = useState(0);
  const visit = VISITS[index];
  return <Frame title="크롤러가 주소 하나를 만나면"
    hint="주소를 고르면 크롤러가 robots.txt, 응답, 메타 태그를 차례로 보고 어떤 결론을 내리는지 보여줍니다. ‘내 정보’를 눌러 robots.txt로 막은 페이지의 noindex가 왜 읽히지 않는지 보세요."
    description="메디수달의 robots.txt와 메타 태그 규칙을 단순하게 옮긴 설명용 시뮬레이션입니다. 실제 사이트나 검색엔진을 호출하지 않습니다.">
    <div className={styles.paths} role="group" aria-label="방문할 주소">
      {VISITS.map((item, i) => <button key={item.label} type="button" className={styles.path} aria-pressed={i === index} onClick={() => setIndex(i)}>{item.label}</button>)}
    </div>
    <p className={chat.readout} style={{ marginTop: 0 }}>방문한 주소 <strong className={styles.code}>{visit.path}</strong></p>
    <ol className={styles.flow} aria-live="polite">
      {visit.steps.map(step => <li key={step.name} data-tone={step.tone} data-state={step.skip ? 'skip' : undefined}><b>{step.name}</b><span className={styles.code}>{step.text}</span></li>)}
    </ol>
    <p className={styles.reasons} style={{ listStyle: 'none', paddingLeft: 0 }}>{visit.verdict}</p>
  </Frame>;
}

/* 2. 이 공고를 검색에 보여줄까 ---------------------------------------------------------------- */

type Job = { status: 'open' | 'closed' | 'unknown'; body: 'full' | 'partial'; source: 'ok' | 'broken'; org: 'known' | 'unknown'; exists: boolean };
const START: Job = { status: 'open', body: 'full', source: 'ok', org: 'known', exists: true };

function judge(job: Job) {
  if (!job.exists) return { page: '404', index: false, sitemap: false, reasons: ['공고가 없어요. 404로 답하고 noindex를 붙여요.'] };
  const reasons: string[] = [];
  if (job.status === 'closed') reasons.push('마감된 공고예요. 지원할 수 없는 공고를 검색에 보여주지 않아요.');
  if (job.status === 'unknown') reasons.push('모집 상태를 확인하지 못했어요. 모집 중이라고 단정하지 않아요.');
  if (job.body === 'partial') reasons.push('원문 본문을 일부만 수집했어요. 내용이 부족한 페이지예요.');
  if (job.source === 'broken') reasons.push('원문에 접근하지 못했어요. 원문 링크를 보장할 수 없어요.');
  if (job.org === 'unknown') reasons.push('기관이나 직무를 확인하지 못했어요.');
  const index = reasons.length === 0;
  if (index) reasons.push('모든 조건을 통과했어요. 색인하고 사이트맵에 넣어요.');
  return { page: '200', index, sitemap: index, reasons };
}

function Choice<T extends string>({ legend, name, value, options, onChange }: { legend: string; name: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return <fieldset className={styles.group}>
    <legend>{legend}</legend>
    {options.map(([key, label]) => <label key={key} className={chat.toggle}>
      <input type="radio" name={name} checked={value === key} onChange={() => onChange(key)} />{label}
    </label>)}
  </fieldset>;
}

export function IndexDecisionDemo() {
  const [job, setJob] = useState<Job>(START);
  const set = <K extends keyof Job>(key: K) => (value: Job[K]) => setJob(current => ({ ...current, [key]: value }));
  const result = judge(job);
  const changed = JSON.stringify(job) !== JSON.stringify(START);
  const off = !job.exists;

  return <Frame title="이 공고를 검색에 보여줄까"
    hint="공고의 상태를 바꿔 보세요. 조건 하나만 어긋나도 페이지는 남기되 noindex로 바뀌고 사이트맵에서 빠집니다. 공고가 아예 없으면 404입니다."
    description="메디수달의 색인 기준(모집 중, 본문 전체 수집, 원문 정상, 기관·직무 확인)을 옮긴 설명용 시뮬레이션입니다. 실제 사이트를 호출하지 않습니다."
    actions={<Restart label="색인 판정 데모" onClick={() => setJob(START)} disabled={!changed} />}>
    <label className={chat.toggle} style={{ marginBottom: 10 }}>
      <input type="checkbox" checked={off} onChange={event => set('exists')(!event.target.checked)} />공고가 삭제됨
    </label>
    <div style={{ opacity: off ? .45 : 1 }} aria-disabled={off}>
      <Choice legend="모집 상태" name="status" value={job.status} options={[['open', '모집 중'], ['closed', '마감'], ['unknown', '확인 못 함']]} onChange={set('status')} />
      <Choice legend="본문" name="body" value={job.body} options={[['full', '전체 수집'], ['partial', '일부만 수집']]} onChange={set('body')} />
      <Choice legend="원문" name="source" value={job.source} options={[['ok', '정상'], ['broken', '접근 실패']]} onChange={set('source')} />
      <Choice legend="기관·직무" name="org" value={job.org} options={[['known', '확인'], ['unknown', '확인 못 함']]} onChange={set('org')} />
    </div>
    <div className={styles.result} aria-live="polite">
      <div className={styles.cell} data-tone={result.page === '200' ? 'done' : 'error'}><small>페이지</small><b>{result.page === '200' ? '200 · 보여줌' : '404 · 없음'}</b></div>
      <div className={styles.cell} data-tone={result.index ? 'done' : 'error'}><small>검색 색인</small><b>{result.index ? 'index' : 'noindex'}</b></div>
      <div className={styles.cell} data-tone={result.sitemap ? 'done' : 'error'}><small>사이트맵</small><b>{result.sitemap ? '포함' : '제외'}</b></div>
    </div>
    <ul className={styles.reasons}>{result.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
  </Frame>;
}

/* 3. 이 주소의 대표 주소는 ------------------------------------------------------------------- */

const MERGED: Record<string, string> = { 'b3e1-old': '7ac5-new' };
const PRESETS = ['/jobs?region=seoul&page=3', '/jobs/7ac5-new?utm_source=kakao', '/jobs/b3e1-old', '/jobs?sort=deadline', '/jobs/7ac5-new'];

function resolve(input: string) {
  let url: URL;
  try { url = new URL(input.trim() || '/', 'https://medisudal.vercel.app'); } catch { return null; }
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const detail = path.match(/^\/jobs\/([^/]+)$/);
  if (detail && MERGED[detail[1]]) {
    const target = `/jobs/${MERGED[detail[1]]}`;
    return { status: '308 영구 이동', canonical: target, tone: 'active' as Tone, note: `합쳐진 옛 공고 ID예요. ${target}로 영구 이동하고, 대표 주소도 새 공고예요.` };
  }
  const dropped = [...url.searchParams.keys()];
  const note = dropped.length
    ? `${dropped.map(key => `?${key}`).join(', ')}는 내용을 바꾸지 않는 쿼리로 보고 대표 주소에서 뺐어요.`
    : '쿼리가 없는 주소라 자기 자신이 대표 주소예요.';
  const pageNote = url.searchParams.has('page') ? ' Google 문서는 페이지마다 자기 자신을 대표 주소로 두라고 권하지만, 메디수달은 목록을 하나로 모으고 공고는 사이트맵으로 찾게 했어요.' : '';
  return { status: '200 OK', canonical: path, tone: 'done' as Tone, note: note + pageNote };
}

export function CanonicalDemo() {
  const [value, setValue] = useState(PRESETS[0]);
  const result = resolve(value);
  return <Frame title="이 주소의 대표 주소는 무엇일까"
    hint="주소를 고르거나 직접 입력해 보세요. 필터·페이지·추적 쿼리는 떼고, 합쳐진 옛 공고는 새 공고로 영구 이동합니다."
    description="메디수달의 canonical 규칙을 단순하게 옮긴 설명용 계산기입니다. 공고 ID는 예시이며 실제 사이트를 호출하지 않습니다."
    actions={<Restart label="대표 주소 데모" onClick={() => setValue(PRESETS[0])} disabled={value === PRESETS[0]} />}>
    <div className={styles.paths} role="group" aria-label="예시 주소">
      {PRESETS.map(preset => <button key={preset} type="button" className={styles.path} aria-pressed={value === preset} onClick={() => setValue(preset)}>{preset}</button>)}
    </div>
    <label className={styles.url}>
      <span className={chat.srOnly}>확인할 주소</span>
      <input value={value} onChange={event => setValue(event.target.value)} spellCheck={false} autoComplete="off" />
    </label>
    {result ? <>
      <div className={styles.result} aria-live="polite" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <div className={styles.cell} data-tone={result.tone}><small>응답</small><b>{result.status}</b></div>
        <div className={styles.cell} data-tone="done"><small>대표 주소 (canonical)</small><b className={styles.code}>{result.canonical}</b></div>
      </div>
      <p className={styles.reasons} style={{ paddingLeft: 0 }}>{result.note}</p>
    </> : <p className={styles.reasons} style={{ paddingLeft: 0 }}>주소 형식이 아니에요.</p>}
  </Frame>;
}
