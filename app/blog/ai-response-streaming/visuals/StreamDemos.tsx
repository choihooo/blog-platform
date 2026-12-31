'use client';

import { Fragment, useRef, useState, type ReactNode } from 'react';
import { Dots, Frame, Restart, Window } from '../../ai-chat-ux/visuals/ChatDemos';
import { typed, useDemoClock } from '../../ai-chat-ux/visuals/clock';
import chat from '../../ai-chat-ux/visuals/chat.module.css';
import styles from './stream.module.css';

/* 모든 데모는 설명용 시뮬레이션입니다. 실제 AI나 서버를 호출하지 않으며, 시간 값도 설명을 위해 정한 값입니다. */

const sec = (ms: number) => `${(ms / 1000).toFixed(1)}초`;

/** Shows line breaks as a visible ↵ so a reader can see where SSE blocks end. */
function WithBreaks({ text }: { text: string }) {
  const parts = text.split('\n');
  return <>{parts.map((part, index) => <Fragment key={index}>{part}{index < parts.length - 1 && <><span className={styles.newline}>↵</span>{'\n'}</>}</Fragment>)}</>;
}

/* 1. 한 번에 보여주기 vs 흘려 보여주기 ----------------------------------------------------- */

const COMPARE_TEXT = '채혈 실습에서 맡은 일을 조금 더 알려 주세요. 환자를 안내했나요, 아니면 검체를 다뤘나요? 기억나는 장면 하나면 충분해요.';
const COMPARE_END = 3000;
const COMPARE_TTFT = 600;

export function CompareDemo() {
  const root = useRef<HTMLElement>(null);
  const clock = useDemoClock(root, COMPARE_END + 200);
  const t = clock.time;
  const started = t > 0 || clock.running;
  const perChar = (COMPARE_END - COMPARE_TTFT) / COMPARE_TEXT.length;
  const streamed = t >= COMPARE_TTFT ? typed(COMPARE_TEXT, t - COMPARE_TTFT, perChar) : '';

  return <Frame rootRef={root} title="같은 3초, 다르게 느껴지는 이유"
    hint="두 화면 모두 답변이 끝나는 시간은 3초로 같습니다. 재생을 누르고 언제 처음 글자가 보이는지 비교해 보세요."
    description="첫 글자 0.6초, 전체 3초로 정한 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="비교 데모" onClick={clock.reset} />}>
    <div className={chat.controls}>
      <button className={`${chat.button} ${chat.primaryButton}`} type="button" onClick={clock.start} disabled={clock.running}>{started ? '다시 재생' : '재생'}</button>
      <span className={chat.readout} style={{ marginTop: 0 }}>지금 <strong>{sec(Math.min(t, COMPARE_END))}</strong></span>
    </div>
    <div className={chat.split}>
      <div>
        <div className={chat.paneTitle}>다 만든 뒤 한 번에</div>
        <Window title="AI 대화">
          <div className={chat.thread} style={{ minHeight: 150 }}>
            {started && t < COMPARE_END && <div className={styles.center}><span className={styles.spinner} aria-hidden="true" />기다리는 중</div>}
            {t >= COMPARE_END && <div className={chat.bubble} data-role="assistant">{COMPARE_TEXT}</div>}
          </div>
        </Window>
        <div className={chat.readout}><span>첫 글자 <strong>{t >= COMPARE_END ? '3.0초' : '—'}</strong></span><span>끝 <strong>{t >= COMPARE_END ? '3.0초' : '—'}</strong></span></div>
      </div>
      <div>
        <div className={chat.paneTitle}>만드는 대로 흘려서</div>
        <Window title="AI 대화">
          <div className={chat.thread} style={{ minHeight: 150 }}>
            {started && t < COMPARE_TTFT && <span className={chat.status}><Dots />답변을 생각하고 있어요…</span>}
            {streamed && <div className={chat.bubble} data-role="assistant">{streamed}{t < COMPARE_END && <span className={chat.caret} aria-hidden="true" />}</div>}
          </div>
        </Window>
        <div className={chat.readout}><span>첫 글자 <strong>{t >= COMPARE_TTFT ? '0.6초' : '—'}</strong></span><span>끝 <strong>{t >= COMPARE_END ? '3.0초' : '—'}</strong></span></div>
      </div>
    </div>
  </Frame>;
}

/* 2. 바이트 조각이 이벤트가 되기까지 ----------------------------------------------------------- */

const SSE_RAW = [
  'event: status\ndata: {"status":"generating"}\n\n',
  'event: delta\ndata: {"text":"채혈 실습에서"}\n\n',
  'event: delta\ndata: {"text":" 맡은 일을"}\n\n',
  'event: result\ndata: {"saved":true}\n\n',
  'event: done\ndata: {}\n\n',
].join('');
/** Where the network happens to cut the bytes: in the middle of lines, JSON and block ends. */
const SSE_CUTS = (() => {
  const after = (needle: string, from = 0) => SSE_RAW.indexOf(needle, from) + needle.length;
  return [
    after('event: sta'),
    after('"generating"}\n'),
    after('{"text":"채혈 '),
    after('data: {"text":" 맡'),
    after('"saved":true}\n\n'),
    SSE_RAW.length,
  ];
})();
const SSE_CHUNKS = SSE_CUTS.map((end, index) => SSE_RAW.slice(index === 0 ? 0 : SSE_CUTS[index - 1], end));

type ParsedEvent = { name: string; data: string };
function parseUpTo(count: number) {
  let buffer = '';
  const events: ParsedEvent[] = [];
  for (const chunk of SSE_CHUNKS.slice(0, count)) {
    buffer += chunk;
    let end: number;
    while ((end = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      let name = 'message';
      const data: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) name = line.slice(6).trim();
        else if (line.startsWith('data:')) data.push(line.slice(5).trim());
      }
      events.push({ name, data: data.join('\n') });
    }
  }
  return { buffer, events };
}

export function SseParserDemo() {
  const [count, setCount] = useState(0);
  const { buffer, events } = parseUpTo(count);
  const chunk = count > 0 ? SSE_CHUNKS[count - 1] : '';
  const added = events.length - parseUpTo(Math.max(0, count - 1)).events.length;

  return <Frame title="조각으로 온 바이트를 이벤트로 나누기"
    hint="네트워크는 이벤트 경계를 지켜 주지 않습니다. ‘다음 조각’을 누르며, 줄 중간에서 잘린 조각이 버퍼에 모였다가 빈 줄(↵↵)을 만나는 순간 이벤트가 되는 과정을 보세요."
    description="실제 SSE 파서와 같은 규칙으로 미리 정한 조각을 나누는 설명용 시뮬레이션입니다. 네트워크 요청을 보내지 않습니다."
    actions={<Restart label="SSE 파서 데모" onClick={() => setCount(0)} disabled={count === 0} />}>
    <div className={chat.controls}>
      <button className={`${chat.button} ${chat.primaryButton}`} type="button" onClick={() => setCount(value => value + 1)} disabled={count >= SSE_CHUNKS.length}>
        {count >= SSE_CHUNKS.length ? '모든 조각을 받았어요' : `다음 조각 (${count + 1}/${SSE_CHUNKS.length})`}
      </button>
    </div>
    <div className={chat.split}>
      <div>
        <div className={styles.label}><span>방금 받은 조각</span></div>
        <pre className={styles.raw} data-placeholder="아직 받은 조각이 없어요">{chunk && <mark className={styles.mark}><WithBreaks text={chunk} /></mark>}</pre>
        <div className={styles.label}><span>버퍼 · 아직 이벤트가 되지 못한 글</span><span>{buffer.length}자</span></div>
        <pre className={styles.raw} data-placeholder="비어 있어요"><WithBreaks text={buffer} /></pre>
      </div>
      <div>
        <div className={styles.label}><span>꺼낸 이벤트</span><span aria-live="polite">{count > 0 && (added ? `이번 조각에서 ${added}개` : '이번 조각에서는 없음')}</span></div>
        {events.length === 0 ? <p className={styles.empty}>빈 줄을 만나기 전까지는 이벤트가 없어요</p> : <ol className={styles.events}>
          {events.map((event, index) => <li key={index} className={styles.event} data-kind={event.name}><b>{event.name}</b><span>{event.data}</span></li>)}
        </ol>}
      </div>
    </div>
  </Frame>;
}

/* 3. 언제 끝났다고 볼까 --------------------------------------------------------------------- */

type Scenario = 'normal' | 'error' | 'closed' | 'lost';
type Step = { at: number; kind: string; text: string };
const SCENARIOS: Record<Scenario, { label: string; steps: Step[]; verdict: { tone: string; title: string; lines: string[] } }> = {
  normal: {
    label: '정상 종료',
    steps: [
      { at: 300, kind: 'status', text: 'generating' }, { at: 700, kind: 'delta', text: '채혈 실습에서' },
      { at: 1100, kind: 'delta', text: ' 맡은 일을…' }, { at: 1500, kind: 'result', text: '저장된 답변' }, { at: 1700, kind: 'done', text: '' },
    ],
    verdict: { tone: 'done', title: 'result 뒤에 done이 왔어요 → 성공', lines: ['result에 담긴 저장된 답변을 확정해 보여줘요.'] },
  },
  error: {
    label: '오류로 종료',
    steps: [
      { at: 300, kind: 'status', text: 'generating' }, { at: 700, kind: 'delta', text: '채혈 실습에서' },
      { at: 1500, kind: 'error', text: 'PROVIDER_TIMEOUT' }, { at: 1700, kind: 'done', text: '' },
    ],
    verdict: { tone: 'error', title: 'error 뒤에 done이 왔어요 → 그 코드의 실패', lines: ['화면에 보이던 부분 글은 지우고, 코드에 맞는 안내와 다시 보내기를 보여줘요.'] },
  },
  closed: {
    label: 'done 없이 닫힘',
    steps: [
      { at: 300, kind: 'status', text: 'generating' }, { at: 700, kind: 'delta', text: '채혈 실습에서' },
      { at: 1100, kind: 'delta', text: ' 맡은 일을…' }, { at: 1600, kind: 'closed', text: 'HTTP 200, 오류 없이 스트림이 닫힘' },
      { at: 2300, kind: 'lookup', text: 'GET /requests/{id} → succeeded' },
    ],
    verdict: { tone: 'done', title: 'done이 없으니 일단 실패로 보고, 상태를 물었어요', lines: ['서버는 연결이 끊긴 뒤에도 저장을 마쳤어요.', '저장된 답변을 다시 불러와 보여줘요. 받은 delta는 근거로 쓰지 않아요.'] },
  },
  lost: {
    label: '연결 끊김',
    steps: [
      { at: 300, kind: 'status', text: 'generating' }, { at: 700, kind: 'delta', text: '채혈 실습에서' },
      { at: 1000, kind: 'closed', text: '읽는 중 연결이 끊김' }, { at: 1600, kind: 'lookup', text: 'GET /requests/{id} → running' },
      { at: 3600, kind: 'lookup', text: '2초 뒤 다시 GET → succeeded' },
    ],
    verdict: { tone: 'done', title: '서버가 아직 실행 중이라 잠시 뒤 다시 물었어요', lines: ['같은 요청을 다시 실행해 결과를 받으려 하지 않아요. 모델을 또 부르면 비용이 다시 들어요.', '실행 제한이 지나도 끝나지 않으면 서버가 실패로 정리해요.'] },
  },
};

export function EndingDemo() {
  const root = useRef<HTMLElement>(null);
  const [scenario, setScenario] = useState<Scenario>('closed');
  const { steps, verdict } = SCENARIOS[scenario];
  const end = steps[steps.length - 1].at + 200;
  const clock = useDemoClock(root, end);
  const t = clock.time;
  const arrived = steps.filter(step => step.at <= t);
  const finished = t >= end;
  const choose = (next: Scenario) => { setScenario(next); clock.reset(); };

  return <Frame rootRef={root} title="스트림이 끝나는 네 가지 방식"
    hint="끝나는 방식을 고르고 재생해 보세요. 성공으로 보는 것은 result 뒤에 done이 왔을 때뿐입니다. done 없이 닫히면 서버에 상태를 다시 물어 확정합니다."
    description="미리 정한 이벤트 순서를 재생하는 설명용 시뮬레이션입니다. 실제 서버를 호출하지 않습니다."
    actions={<Restart label="종료 판정 데모" onClick={clock.reset} />}>
    <div className={chat.controls}>
      <button className={`${chat.button} ${chat.primaryButton}`} type="button" onClick={clock.start} disabled={clock.running}>{t > 0 ? '다시 재생' : '재생'}</button>
      <div role="radiogroup" aria-label="끝나는 방식" style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '6px 12px' }}>
        {(Object.keys(SCENARIOS) as Scenario[]).map(key => <label key={key} className={chat.toggle}>
          <input type="radio" name="ending" checked={scenario === key} disabled={clock.running} onChange={() => choose(key)} />{SCENARIOS[key].label}
        </label>)}
      </div>
    </div>
    <div className={styles.label}><span>받은 것</span><span>{sec(t)}</span></div>
    {arrived.length === 0 ? <p className={styles.empty}>재생하면 이벤트가 차례로 도착해요</p> : <ol className={styles.events}>
      {arrived.map((step, index) => <li key={index} className={styles.event} data-kind={step.kind === 'closed' ? 'error' : step.kind}>
        <b>{{ closed: '닫힘', lookup: '상태 조회' }[step.kind] ?? step.kind}</b><span>{step.text}</span><small>{sec(step.at)}</small>
      </li>)}
    </ol>}
    {finished && <div className={styles.verdict} data-tone={verdict.tone} role="status">
      <strong>{verdict.title}</strong>
      <ol>{verdict.lines.map(line => <li key={line}>{line}</li>)}</ol>
    </div>}
  </Frame>;
}

/* 4. JSON으로 답하는 모델 -------------------------------------------------------------------- */

const JSON_OUTPUT = '{"reply":"채혈 실습을 하셨군요.","question":"그때 채혈실은 어떤 상황이었나요?","options":["병동 실습 중","외래 채혈실 실습 중"]}';
const JSON_STEP_MS = 90;
const JSON_CHUNK = 5;
const JSON_END = Math.ceil(JSON_OUTPUT.length / JSON_CHUNK) * JSON_STEP_MS;

/** The text of a string field read so far, or null before the field begins. */
function fieldSoFar(raw: string, key: string) {
  const start = raw.indexOf(`"${key}":"`);
  if (start < 0) return null;
  const from = start + key.length + 4;
  const close = raw.indexOf('"', from);
  return raw.slice(from, close < 0 ? raw.length : close);
}

export function JsonStreamDemo() {
  const root = useRef<HTMLElement>(null);
  const clock = useDemoClock(root, JSON_END + 400);
  const t = clock.time;
  const raw = JSON_OUTPUT.slice(0, Math.floor(t / JSON_STEP_MS) * JSON_CHUNK);
  const reply = fieldSoFar(raw, 'reply');
  const question = fieldSoFar(raw, 'question');
  const done = t >= JSON_END + 400;

  return <Frame rootRef={root} title="JSON으로 답하는 모델을 흘려 보내면"
    hint="모델은 답과 질문, 선택지를 JSON 하나로 보냅니다. 받은 조각을 그대로 보여주면 괄호와 필드 이름까지 화면에 나옵니다. 오른쪽은 서버가 필요한 글만 꺼내 보내는 경우입니다."
    description="미리 정한 JSON 출력을 조각으로 나눠 재생하는 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="JSON 스트리밍 데모" onClick={clock.reset} />}>
    <div className={chat.controls}>
      <button className={`${chat.button} ${chat.primaryButton}`} type="button" onClick={clock.start} disabled={clock.running}>{t > 0 ? '다시 재생' : '재생'}</button>
    </div>
    <div className={chat.split}>
      <div>
        <div className={chat.paneTitle}>받은 조각 그대로</div>
        <pre className={styles.raw} data-size="tall" data-placeholder="재생하면 원문이 쌓여요">{raw}</pre>
      </div>
      <div>
        <div className={chat.paneTitle}>필요한 글만 꺼내서</div>
        <Window title="AI 대화">
          <div className={chat.thread} style={{ minHeight: 132 }}>
            {reply !== null && reply !== '' && <div className={chat.bubble} data-role="assistant">{reply}</div>}
            {question !== null && question !== '' && <div className={styles.card}>{question}</div>}
            {done ? <div className={chat.chips} style={{ padding: 0 }}><span className={chat.chip} style={{ display: 'inline-flex', alignItems: 'center' }}>병동 실습 중</span><span className={chat.chip} style={{ display: 'inline-flex', alignItems: 'center' }}>외래 채혈실 실습 중</span></div>
              : question !== null && <span className={chat.meta}>선택지는 result가 오면 보여줘요</span>}
          </div>
        </Window>
      </div>
    </div>
  </Frame>;
}

/* 5. 흘려 보내면서 검증하기 ------------------------------------------------------------------- */

const USER_TEXT = '오전 8시~10시에 20명 넘게 기다렸어요';
const USER_NUMBERS = new Set((USER_TEXT.match(/\d+(?:[.,]\d+)*/g) ?? []));
const MODEL_CHUNKS = ['대기 인원이 ', '2', '0명을 넘', '었고, 대기 시간을 ', '3', '0% 줄였습니다.'];

/** Same rule as the server: stop at the first number that may still grow or that the user never wrote. */
function release(received: string, ended: boolean) {
  for (const match of received.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const index = match.index ?? 0;
    const rest = received.slice(index + match[0].length);
    const unfinished = !ended && /^[.,]?$/.test(rest);
    const invented = !unfinished && !USER_NUMBERS.has(match[0]);
    if (unfinished) return { sent: received.slice(0, index), held: received.slice(index), blocked: '', number: match[0] };
    if (invented) return { sent: received.slice(0, index), held: '', blocked: received.slice(index), number: match[0] };
  }
  return { sent: received, held: '', blocked: '', number: '' };
}

export function GroundedStreamDemo() {
  const [count, setCount] = useState(0);
  const ended = count >= MODEL_CHUNKS.length;
  const received = MODEL_CHUNKS.slice(0, count).join('');
  const { sent, held, blocked, number } = release(received, ended);
  let note: ReactNode = '‘다음 조각’을 눌러 모델의 출력을 한 조각씩 받아 보세요.';
  if (blocked) note = <>‘{number}’은 사용자가 쓴 글에 없는 숫자예요. 그 앞까지만 보내고, 이 답변은 전체 검증에서 다시 확인해요.</>;
  else if (held) note = <>‘{number}’ 뒤에 숫자가 더 올 수 있어요({number} → {number}0, {number}00). 다음 글자가 올 때까지 서버에 둬요.</>;
  else if (count > 0) note = '지금까지 받은 숫자는 모두 사용자가 쓴 글에 있어요. 받은 만큼 보내요.';

  return <Frame title="지어낸 숫자는 화면에 닿기 전에 멈추기"
    hint="사용자는 ‘8시~10시’, ‘20명’만 말했습니다. 모델이 ‘30%’를 지어내면 어디서 멈추는지 보세요. 아직 끝나지 않은 숫자는 잠시 붙잡아 둡니다."
    description="서버의 숫자 확인 규칙을 단순하게 옮긴 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="숫자 검증 데모" onClick={() => setCount(0)} disabled={count === 0} />}>
    <div className={chat.controls}>
      <button className={`${chat.button} ${chat.primaryButton}`} type="button" onClick={() => setCount(value => value + 1)} disabled={ended}>
        {ended ? '모든 조각을 받았어요' : `다음 조각 (${count + 1}/${MODEL_CHUNKS.length})`}
      </button>
      <span className={chat.readout} style={{ marginTop: 0 }}>사용자가 쓴 글 <strong>{USER_TEXT}</strong></span>
    </div>
    <div className={chat.split}>
      <div>
        <div className={styles.label}><span>서버가 받은 글</span></div>
        <pre className={styles.raw} data-placeholder="아직 받은 글이 없어요">{received}</pre>
      </div>
      <div>
        <div className={styles.label}><span>화면으로 보낸 글</span></div>
        <pre className={styles.raw} data-placeholder="아직 보낸 글이 없어요">{sent}{held && <span className={styles.held}>{held}</span>}{blocked && <span className={styles.blocked}>{blocked}</span>}</pre>
      </div>
    </div>
    <p className={chat.notice} data-tone={blocked ? 'error' : undefined} role="status">{note}</p>
  </Frame>;
}

/* 6. 도착하는 속도와 보여주는 속도 ------------------------------------------------------------ */

const PACE_TEXT = '좋아요 👩‍⚕️ 채혈실이 붐비는 시간에 순서를 정리한 경험이네요. 그때 공복 검사 환자와 일반 환자는 어떻게 나눠서 안내했나요? 기억나는 만큼 적어 주세요.';
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
const GRAPHEMES = segmenter ? Array.from(segmenter.segment(PACE_TEXT), ({ segment }) => segment) : Array.from(PACE_TEXT);
const ARRIVALS = [{ at: 500, count: 38 }, { at: 600, count: GRAPHEMES.length }];
const PACE = 40;
const WINDOW_MS = 2000;
const TICK = 33;

const receivedAt = (t: number) => ARRIVALS.filter(arrival => arrival.at <= t).reduce((max, arrival) => Math.max(max, arrival.count), 0);

/** Characters shown at `t`: at least 40 a second, faster so that waiting text is shown within ~2 s. */
function pacedAt(t: number) {
  let shown = 0;
  let rate = PACE;
  let previous = 0;
  for (let now = 0; now <= t; now += TICK) {
    const received = receivedAt(now);
    if (received !== previous) { rate = Math.max(PACE, ((received - shown) * 1000) / WINDOW_MS); previous = received; }
    shown = Math.min(received, shown + (rate * TICK) / 1000);
  }
  return Math.floor(shown);
}
const PACE_END = (() => { let t = 0; while (pacedAt(t) < GRAPHEMES.length && t < 10000) t += TICK; return t; })();

export function PacingDemo() {
  const root = useRef<HTMLElement>(null);
  const clock = useDemoClock(root, PACE_END + 200);
  const t = clock.time;
  const raw = receivedAt(t);
  const paced = Math.min(pacedAt(t), raw);
  const started = t > 0 || clock.running;

  return <Frame rootRef={root} title="몰아서 도착한 글을 고르게 보여주기"
    hint="모델이 0.5초와 0.6초에 글을 몰아서 보냅니다. 받은 대로 보여주면 글이 덩어리로 튀어나오고, 오른쪽은 받은 글을 초당 약 40자 이상의 고른 속도로 이어 씁니다."
    description="도착 0.5초·0.6초, 초당 40자, 약 2초 안에 끝내는 규칙을 옮긴 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="표시 속도 데모" onClick={clock.reset} />}>
    <div className={chat.controls}>
      <button className={`${chat.button} ${chat.primaryButton}`} type="button" onClick={clock.start} disabled={clock.running}>{started ? '다시 재생' : '재생'}</button>
      <span className={chat.readout} style={{ marginTop: 0 }}>받은 글자 <strong>{raw}/{GRAPHEMES.length}</strong></span>
    </div>
    <div className={chat.split}>
      <div>
        <div className={chat.paneTitle}>받은 대로 바로</div>
        <Window title="AI 대화">
          <div className={chat.thread} style={{ minHeight: 132 }}>
            {raw > 0 && <div className={chat.bubble} data-role="assistant">{GRAPHEMES.slice(0, raw).join('')}</div>}
          </div>
        </Window>
      </div>
      <div>
        <div className={chat.paneTitle}>고른 속도로</div>
        <Window title="AI 대화">
          <div className={chat.thread} style={{ minHeight: 132 }}>
            {paced > 0 && <div className={chat.bubble} data-role="assistant">{GRAPHEMES.slice(0, paced).join('')}{paced < GRAPHEMES.length && <span className={chat.caret} aria-hidden="true" />}</div>}
          </div>
        </Window>
        <div className={chat.readout}><span>보인 글자 <strong>{paced}/{GRAPHEMES.length}</strong></span></div>
      </div>
    </div>
    <div className={styles.timeline} aria-hidden="true">
      {ARRIVALS.map(arrival => <span key={arrival.at}><span className={styles.tick} style={{ left: `${(arrival.at / (PACE_END + 200)) * 100}%` }} /></span>)}
      <span className={styles.tickLabel} style={{ left: `${(ARRIVALS[0].at / (PACE_END + 200)) * 100}%` }}>도착</span>
      <span className={styles.cursor} style={{ left: `${Math.min(1, t / (PACE_END + 200)) * 100}%` }} />
    </div>
  </Frame>;
}
