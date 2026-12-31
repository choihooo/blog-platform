'use client';

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowUp, Check, RotateCcw, Square, X } from 'lucide-react';
import ui from '@/app/blog/typescript-compiler-performance/visuals/visuals.module.css';
import { typed, useDemoClock } from './clock';
import styles from './chat.module.css';

/* 모든 데모는 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않으며, 시간 값도 설명을 위해 정한 값입니다. */

export function Frame({ title, hint, description, actions, children, rootRef }: {
  title: string; hint: string; description: string; actions?: ReactNode; children: ReactNode;
  rootRef?: React.RefObject<HTMLElement | null>;
}) {
  return <figure ref={rootRef as React.RefObject<HTMLElement>} className={`not-prose ${ui.frame} ${styles.root}`} aria-label={title} aria-description={description}>
    <figcaption className={styles.title}>{title}</figcaption>
    <p className={styles.hint}>{hint}</p>
    {actions && <div className={styles.actions}>{actions}</div>}
    {children}
  </figure>;
}

export function Restart({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return <button className={styles.iconButton} type="button" title="처음부터" aria-label={`${label} 처음부터`} onClick={onClick} disabled={disabled}><RotateCcw size={15} /></button>;
}

export function Window({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <div className={styles.window}>
    <div className={styles.windowHead}><span>{title}</span>{note && <small>{note}</small>}</div>
    {children}
  </div>;
}

export function Dots() {
  return <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>;
}

type StepState = 'pending' | 'active' | 'done' | 'error';
function Steps({ items }: { items: { label: string; state: StepState }[] }) {
  return <ol className={styles.steps}>
    {items.map(({ label, state }) => <li key={label} className={styles.step} data-state={state}>
      <span className={styles.stepMark} aria-hidden="true">{state === 'done' ? <Check size={10} /> : state === 'error' ? <X size={10} /> : null}</span>
      {label}<span className={styles.srOnly}>{{ pending: ' 대기', active: ' 진행 중', done: ' 완료', error: ' 실패' }[state]}</span>
    </li>)}
  </ol>;
}

/* 1. Streaming · Thinking · Status Indicator ------------------------------------------------ */

const WAIT_ANSWER = '채혈 실습에서 맡은 일을 조금 더 알려 주세요. 환자를 안내했나요, 검체를 다뤘나요?';
const THINK_MS = 1200;
const CHAR_MS = 40;
const WRITE_END = THINK_MS + WAIT_ANSWER.length * CHAR_MS;
const SAVE_END = WRITE_END + 800;
const CUT_AT = THINK_MS + 900;
const CHECK_END = CUT_AT + 1000;

export function StreamingStatusDemo() {
  const root = useRef<HTMLElement>(null);
  const [cut, setCut] = useState(false);
  const [sent, setSent] = useState(false);
  const clock = useDemoClock(root, cut ? CHECK_END : SAVE_END);
  const t = clock.time;
  const send = () => { setSent(true); clock.start(); };

  const writing = cut ? Math.min(t, CUT_AT) : Math.min(t, WRITE_END);
  const text = t >= THINK_MS ? typed(WAIT_ANSWER, writing - THINK_MS, CHAR_MS) : '';
  const phase = !sent ? 'idle'
    : t < THINK_MS ? 'thinking'
    : cut ? (t < CUT_AT ? 'writing' : t < CHECK_END ? 'checking' : 'lost')
    : t < WRITE_END ? 'writing' : t < SAVE_END ? 'saving' : 'done';
  const statusText: Record<string, string> = {
    thinking: '답변을 생각하고 있어요…', writing: '답변을 쓰고 있어요…', saving: '답변을 저장하고 있어요…',
    checking: '연결이 끊겼어요. 저장된 결과를 확인하고 있어요…',
  };
  const order = ['thinking', 'writing', 'saving'];
  const stepState = (step: string): StepState => {
    if (phase === 'idle') return 'pending';
    if (phase === 'done') return 'done';
    if (phase === 'checking' || phase === 'lost') return step === 'thinking' ? 'done' : step === 'writing' ? 'error' : 'pending';
    const now = order.indexOf(phase), at = order.indexOf(step);
    return at < now ? 'done' : at === now ? 'active' : 'pending';
  };

  return <Frame rootRef={root} title="기다리는 동안 무엇을 보여줄까요?"
    hint="보내기를 누르면 생각 → 쓰기 → 저장 단계가 차례로 바뀝니다. ‘중간에 연결 끊기’를 켜면 끊긴 스트림을 어떻게 다루는지 볼 수 있어요."
    description="생각 1.2초, 글자당 0.04초, 저장 0.8초로 정한 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="스트리밍 데모" onClick={() => { setSent(false); clock.reset(); }} />}>
    <div className={styles.controls}>
      <button className={`${styles.button} ${styles.primaryButton}`} type="button" onClick={send} disabled={clock.running}>{sent ? '다시 보내기' : '보내기'}</button>
      <label className={styles.toggle}><input type="checkbox" checked={cut} disabled={clock.running} onChange={event => { setCut(event.target.checked); setSent(false); clock.reset(); }} />중간에 연결 끊기</label>
    </div>
    <Steps items={[{ label: '생각', state: stepState('thinking') }, { label: '쓰기', state: stepState('writing') }, { label: '저장', state: stepState('saving') }]} />
    <Window title="AI 대화">
      <div className={styles.thread} aria-live="off">
        {sent && <div className={styles.bubble} data-role="user">채혈 실습을 했어요</div>}
        {text && <div className={styles.bubble} data-role="assistant" data-state={phase === 'checking' || phase === 'lost' ? 'draft' : undefined}>
          {text}{phase === 'writing' && <span className={styles.caret} aria-hidden="true" />}
        </div>}
        {(phase === 'checking' || phase === 'lost') && <span className={styles.meta}>확인 전 · 화면에 보인 글을 결과로 믿지 않아요</span>}
        {statusText[phase] && <span className={styles.status}><Dots />{statusText[phase]}</span>}
        {phase === 'lost' && <span className={styles.meta} data-tone="error">저장되지 않았어요 · 같은 내용으로 다시 보낼 수 있어요</span>}
        {phase === 'done' && <span className={styles.meta} data-tone="done">저장됨</span>}
      </div>
    </Window>
    <div className={styles.readout} aria-live="polite">
      <span>첫 글자까지(TTFT) <strong>{phase === 'idle' || phase === 'thinking' ? '—' : `${THINK_MS / 1000}초`}</strong></span>
      <span>지금 단계 <strong>{{ idle: '보내기 전', thinking: '생각', writing: '쓰기', saving: '저장', done: '완료', checking: '결과 확인', lost: '실패' }[phase]}</strong></span>
    </div>
  </Frame>;
}

/* 2. Stop · Retry · Edit · Message Status --------------------------------------------------- */

type Message = { id: number; role: 'user' | 'assistant'; text: string; state?: 'failed' | 'stopped' };
const REPLY = '좋아요. 그때 채혈실은 어떤 상황이었나요? 대기 인원이나 시간대가 기억나면 함께 적어 주세요.';
const REPLY_START = 700;
const REPLY_END = REPLY_START + REPLY.length * CHAR_MS;
const FAIL_AT = 1200;

export function InterruptDemo() {
  const root = useRef<HTMLElement>(null);
  const [messages, setMessages] = useState<Message[]>([{ id: 0, role: 'assistant', text: '실습에서 직접 해본 일 하나를 이야기해 주세요.' }]);
  const [input, setInput] = useState('채혈 실습을 했어요');
  const [fail, setFail] = useState(false);
  const [pending, setPending] = useState<{ fail: boolean } | null>(null);
  const nextId = useRef(1);
  const clock = useDemoClock(root, pending?.fail ? FAIL_AT : REPLY_END);
  const t = clock.time;
  const streaming = pending !== null && clock.running;
  const partial = pending && !pending.fail ? typed(REPLY, t - REPLY_START, CHAR_MS) : '';

  // A run that reached its end settles here: the reply is saved, or the user's message is marked failed.
  useEffect(() => {
    if (!pending || clock.running || t === 0) return;
    const settle = window.setTimeout(() => {
      setMessages(list => {
        if (pending.fail) return list.map((message, index) => index === list.length - 1 ? { ...message, state: 'failed' } : message);
        return [...list, { id: nextId.current++, role: 'assistant', text: REPLY }];
      });
      setPending(null);
    }, 0);
    return () => window.clearTimeout(settle);
  }, [pending, clock.running, t]);

  const send = (text: string) => {
    if (!text.trim() || pending) return;
    setMessages(list => [...list, { id: nextId.current++, role: 'user', text }]);
    setInput('');
    setPending({ fail });
    clock.start();
  };
  const stop = () => {
    clock.stop();
    if (partial) setMessages(list => [...list, { id: nextId.current++, role: 'assistant', text: partial, state: 'stopped' }]);
    setPending(null);
  };
  const retry = (message: Message) => {
    setMessages(list => list.filter(item => item.id !== message.id));
    setMessages(list => [...list, { id: nextId.current++, role: 'user', text: message.text }]);
    setPending({ fail });
    clock.start();
  };
  const edit = (message: Message) => {
    setMessages(list => list.slice(0, list.findIndex(item => item.id === message.id)));
    setInput(message.text);
  };
  const lastUser = [...messages].reverse().find(message => message.role === 'user');
  const reset = () => {
    clock.reset(); setPending(null); setInput('채혈 실습을 했어요');
    setMessages([{ id: 0, role: 'assistant', text: '실습에서 직접 해본 일 하나를 이야기해 주세요.' }]);
  };
  const submit = (event: FormEvent) => { event.preventDefault(); if (streaming) stop(); else send(input); };

  return <Frame rootRef={root} title="언제든 멈추고, 다시 보내고, 고칠 수 있나요?"
    hint="답변이 쓰이는 중에는 보내기 버튼이 멈추기 버튼으로 바뀝니다. ‘전송 실패시키기’를 켜고 보내면 실패한 메시지에 상태와 다시 보내기가 붙어요."
    description="실패는 보낸 뒤 1.2초에 일어나도록 정한 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="멈추기 데모" onClick={reset} />}>
    <div className={styles.controls}>
      <label className={styles.toggle}><input type="checkbox" checked={fail} onChange={event => setFail(event.target.checked)} />전송 실패시키기</label>
    </div>
    <Window title="AI 대화">
      <div className={styles.thread}>
        {messages.map(message => <MessageView key={message.id} message={message}
          onRetry={message.state === 'failed' && !pending ? () => retry(message) : undefined}
          onEdit={message === lastUser && message.state !== 'failed' && !pending ? () => edit(message) : undefined} />)}
        {pending && !pending.fail && t < REPLY_START && <span className={styles.status}><Dots />답변을 생각하고 있어요…</span>}
        {pending && pending.fail && <span className={styles.status}><Dots />보내는 중…</span>}
        {partial && pending && <div className={styles.bubble} data-role="assistant">{partial}<span className={styles.caret} aria-hidden="true" /></div>}
      </div>
      <form className={styles.composer} onSubmit={submit}>
        <label className={styles.srOnly} htmlFor="interrupt-input">답변 입력</label>
        <textarea id="interrupt-input" className={styles.input} rows={1} value={input} disabled={pending !== null} onChange={event => setInput(event.target.value)} placeholder="기억나는 만큼 적어 주세요" />
        <button className={styles.sendButton} type="submit" data-mode={streaming ? 'stop' : 'send'} aria-label={streaming ? '답변 멈추기' : '보내기'} disabled={!streaming && (!input.trim() || pending !== null)}>
          {streaming ? <Square size={12} fill="currentColor" /> : <ArrowUp size={16} />}
        </button>
      </form>
    </Window>
  </Frame>;
}

function MessageView({ message, onRetry, onEdit }: { message: Message; onRetry?: () => void; onEdit?: () => void }) {
  const end = message.role === 'user' ? 'end' : undefined;
  return <>
    <div className={styles.bubble} data-role={message.role} data-state={message.state === 'failed' ? 'failed' : undefined}>{message.text}</div>
    {message.state === 'failed' && <span className={styles.meta} data-align={end} data-tone="error">전송 실패{onRetry && <> · <button className={styles.linkButton} type="button" onClick={onRetry}>다시 보내기</button></>}</span>}
    {message.state === 'stopped' && <span className={styles.meta}>멈춤 · 여기까지만 받았어요</span>}
    {onEdit && <span className={styles.meta} data-align={end}><button className={styles.linkButton} type="button" onClick={onEdit}>고쳐서 다시 보내기</button></span>}
  </>;
}

/* 3. Suggested Replies · Escape Hatch · Guided Conversation --------------------------------- */

const SLOTS = [
  { key: 'S', name: '상황', question: '그때 어떤 상황이었나요?', chips: ['외래 채혈실 실습 중', '병동 실습 중'] },
  { key: 'T', name: '역할', question: '맡은 역할은 무엇이었나요?', chips: ['환자 순서 안내', '검체 라벨 확인'] },
  { key: 'A', name: '행동', question: '직접 한 일은 무엇인가요?', chips: ['순서표를 만들어 붙였어요', '라벨을 두 번 대조했어요'] },
  { key: 'R', name: '결과', question: '무엇이 달라졌나요?', chips: ['대기 줄이 덜 엉켰어요', '오류를 미리 막았어요'] },
  { key: 'I', name: '배운 점', question: '무엇을 배웠나요?', chips: ['환자 입장에서 보기', '확인하는 습관'] },
] as const;

export function GuidedDemo() {
  const [answers, setAnswers] = useState<(string | null)[]>([]);
  const current = answers.length;
  const done = current >= SLOTS.length;
  const thread = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { thread.current?.scrollTo({ top: thread.current.scrollHeight }); }, [current]);

  return <Frame title="무엇을 보낼지 막막하지 않게 하려면?"
    hint="AI 질문 아래 보기를 눌러 답해 보세요. 기억나지 않으면 ‘잘 모르겠음’으로 건너뛸 수 있고, 위쪽 칸이 하나씩 채워집니다."
    description="STAR 다섯 칸을 채우는 안내형 대화의 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="안내형 대화 데모" onClick={() => setAnswers([])} disabled={current === 0} />}>
    <Window title="AI 대화" note={`${answers.filter(Boolean).length}/${SLOTS.length}칸`}>
      <div className={styles.windowHead} style={{ borderBottom: '1px solid var(--line)', justifyContent: 'flex-start' }}>
        <div className={styles.slots} aria-label="채운 칸">
          {SLOTS.map((slot, index) => <span key={slot.key} className={styles.slot} title={slot.name}
            data-state={index < current ? (answers[index] ? 'filled' : 'skipped') : index === current ? 'current' : 'empty'}>{slot.key}</span>)}
        </div>
      </div>
      <div className={styles.thread} data-size="tall" ref={thread}>
        <div className={styles.bubble} data-role="assistant">실습에서 직접 해본 일 하나를 이야기해 주세요. 작은 일도 괜찮아요.</div>
        {SLOTS.slice(0, Math.min(current + 1, SLOTS.length)).map((slot, index) => <div key={slot.key} style={{ display: 'contents' }}>
          <div className={styles.bubble} data-role="assistant">{slot.question}</div>
          {index < current && <div className={styles.bubble} data-role="user" data-state={answers[index] ? undefined : 'draft'}>{answers[index] ?? '이 질문은 건너뛸게요.'}</div>}
        </div>)}
        {done && <div className={styles.bubble} data-role="assistant">{answers.every(Boolean) ? '다섯 칸을 채울 준비가 됐어요.' : `건너뛴 ${answers.filter(answer => !answer).length}칸은 비워 두고, 답한 내용만으로 정리할게요.`}</div>}
      </div>
      {!done && <div className={styles.chips} role="group" aria-label="빠른 답변">
        {SLOTS[current].chips.map(chip => <button key={chip} className={styles.chip} type="button" onClick={() => setAnswers(list => [...list, chip])}>{chip}</button>)}
        <button className={styles.chip} data-kind="skip" type="button" onClick={() => setAnswers(list => [...list, null])}>잘 모르겠음 / 건너뛰기</button>
      </div>}
    </Window>
  </Frame>;
}

/* 4. Artifacts · Apply · Undo ---------------------------------------------------------------- */

type FieldKey = 'situation' | 'action' | 'result';
const FIELDS: { key: FieldKey; label: string; draft: string | null }[] = [
  { key: 'situation', label: 'Situation · 상황', draft: '외래 채혈실 실습 중 오전 대기 인원이 20명을 넘었습니다.' },
  { key: 'action', label: 'Action · 직접 한 일', draft: '공복 검사 환자를 먼저 안내하는 순서표를 만들어 붙였습니다.' },
  { key: 'result', label: 'Result · 결과', draft: null },
];
const HAND_WRITTEN = '순서표를 직접 만들어 붙였다.';
type Doc = Record<FieldKey, string>;
const EMPTY_DOC: Doc = { situation: '', action: '', result: '' };

export function ArtifactDemo() {
  const root = useRef<HTMLElement>(null);
  const [doc, setDoc] = useState<Doc>(EMPTY_DOC);
  const [edited, setEdited] = useState(false);
  const [before, setBefore] = useState<Doc | null>(null);
  const [applied, setApplied] = useState(false);
  const clock = useDemoClock(root, 1400);
  const working = clock.running;

  useEffect(() => {
    if (!working && clock.time > 0 && !applied) {
      const apply = window.setTimeout(() => {
        setDoc(current => {
          const next = { ...current };
          for (const field of FIELDS) if (field.draft && !(edited && field.key === 'action')) next[field.key] = field.draft;
          return next;
        });
        setApplied(true);
      }, 0);
      return () => window.clearTimeout(apply);
    }
  }, [working, clock.time, applied, edited]);

  const organize = () => { setBefore(doc); setApplied(false); clock.start(); };
  const undo = () => { if (before) setDoc(before); setBefore(null); setApplied(false); clock.reset(); };
  const toggleEdit = (value: boolean) => {
    setEdited(value);
    setDoc(current => ({ ...current, action: value ? HAND_WRITTEN : '' }));
    setBefore(null); setApplied(false); clock.reset();
  };
  const fieldState = (key: FieldKey) => {
    if (!applied) return edited && key === 'action' ? 'kept' : undefined;
    if (edited && key === 'action') return 'kept';
    return FIELDS.find(field => field.key === key)?.draft ? 'added' : undefined;
  };
  const fieldTag = (key: FieldKey) => {
    if (edited && key === 'action') return <span className={styles.tag} data-tone="active">직접 고친 칸 · 덮어쓰지 않아요</span>;
    if (!applied) return null;
    return FIELDS.find(field => field.key === key)?.draft ? <span className={styles.tag} data-tone="done">새로 씀</span> : <span className={styles.tag}>답이 없어 비워 뒀어요</span>;
  };

  return <Frame rootRef={root} title="대화와 결과물을 나누면 무엇이 좋을까요?"
    hint="대화에 답이 모여 있습니다. ‘이 정도로 정리하기’를 누르면 결과물에 한꺼번에 반영되고, 되돌릴 수도 있어요. 직접 고친 칸은 덮어쓰지 않습니다."
    description="대화와 결과물을 나눈 화면의 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="결과물 데모" onClick={() => { setDoc(edited ? { ...EMPTY_DOC, action: HAND_WRITTEN } : EMPTY_DOC); setBefore(null); setApplied(false); clock.reset(); }} />}>
    <div className={styles.controls}>
      <button className={`${styles.button} ${styles.primaryButton}`} type="button" onClick={organize} disabled={working || applied}>이 정도로 정리하기</button>
      <button className={styles.button} type="button" onClick={undo} disabled={!applied}>정리하기 전으로 되돌리기</button>
      <label className={styles.toggle}><input type="checkbox" checked={edited} disabled={working} onChange={event => toggleEdit(event.target.checked)} />Action 칸을 직접 고쳐 두기</label>
    </div>
    <div className={`${styles.split} ${styles.split3}`}>
      <Window title="결과물" note={working ? '정리하는 중…' : applied ? '반영됨' : undefined}>
        <div className={styles.doc}>
          {FIELDS.map(field => <div key={field.key} className={styles.field}>
            <div className={styles.fieldHead}><span>{field.label}</span>{fieldTag(field.key)}</div>
            <div className={styles.fieldBox} data-state={fieldState(field.key)} data-placeholder="아직 비어 있어요">{doc[field.key]}</div>
          </div>)}
        </div>
      </Window>
      <Window title="AI 대화" note="답변 3개">
        <div className={styles.thread}>
          <div className={styles.bubble} data-role="user">외래 채혈실에서 아침에 20명 넘게 기다렸어요</div>
          <div className={styles.bubble} data-role="user">공복 환자 먼저 안내하는 순서표를 만들었어요</div>
          <div className={styles.bubble} data-role="user" data-state="draft">이 질문은 건너뛸게요.</div>
          {working && <span className={styles.status}><Dots />대화를 읽고 칸을 쓰고 있어요…</span>}
        </div>
      </Window>
    </div>
  </Frame>;
}

/* 5-1. Optimistic UI vs 서버 확인 후 표시 ------------------------------------------------------ */

const SERVER_AT = 1500;

export function OptimisticDemo() {
  const root = useRef<HTMLElement>(null);
  const [fail, setFail] = useState(true);
  const [sent, setSent] = useState(false);
  const clock = useDemoClock(root, SERVER_AT + 300);
  const answered = sent && clock.time >= SERVER_AT;
  const send = () => { setSent(true); clock.start(); };
  const text = '공복 환자를 먼저 안내했어요';

  return <Frame rootRef={root} title="보낸 메시지를 언제 보여줄까요?"
    hint="같은 메시지를 두 방식으로 보냅니다. 서버 응답은 1.5초 뒤에 옵니다. ‘서버가 저장에 실패함’을 켜고 끄며 차이를 비교해 보세요."
    description="서버 응답을 1.5초 뒤로 정한 설명용 시뮬레이션입니다. 실제 요청을 보내지 않습니다."
    actions={<Restart label="낙관적 UI 데모" onClick={() => { setSent(false); clock.reset(); }} />}>
    <div className={styles.controls}>
      <button className={`${styles.button} ${styles.primaryButton}`} type="button" onClick={send} disabled={clock.running}>{sent ? '다시 보내기' : '보내기'}</button>
      <label className={styles.toggle}><input type="checkbox" checked={fail} disabled={clock.running} onChange={event => { setFail(event.target.checked); setSent(false); clock.reset(); }} />서버가 저장에 실패함</label>
    </div>
    <div className={styles.split}>
      <div>
        <div className={styles.paneTitle}>Optimistic UI · 먼저 보여주기</div>
        <Window title="AI 대화">
          <div className={styles.thread}>
            {sent && <>
              <div className={styles.bubble} data-role="user" data-state={answered && fail ? 'failed' : undefined}>{text}</div>
              <span className={styles.meta} data-align="end" data-tone={answered ? (fail ? 'error' : 'done') : undefined}>
                {!answered ? '보냄' : fail ? '저장 실패 · 보낸 줄 알았던 메시지예요' : '저장됨'}
              </span>
            </>}
          </div>
        </Window>
      </div>
      <div>
        <div className={styles.paneTitle}>서버 확인 후 확정하기</div>
        <Window title="AI 대화">
          <div className={styles.thread}>
            {sent && <>
              <div className={styles.bubble} data-role="user" data-state={!answered ? 'pending' : fail ? 'failed' : undefined}>{text}</div>
              <span className={styles.meta} data-align="end" data-tone={answered ? (fail ? 'error' : 'done') : 'active'}>
                {!answered ? '저장 중…' : fail ? '저장 안 됨 · 다시 보내기' : '저장됨'}
              </span>
            </>}
          </div>
        </Window>
      </div>
    </div>
  </Frame>;
}

/* 5-2. Grounding · Citations ----------------------------------------------------------------- */

const FACTS = ['외래 채혈실 4주 실습', '오전 대기 20명 이상', '공복 환자 우선 순서표'];
const DRAFT = [
  { text: '외래 채혈실 실습 중 오전 대기 인원이 20명을 넘는 상황을 겪었습니다.', sources: [0, 1] },
  { text: '공복 검사 환자를 먼저 안내하는 순서표를 만들어 붙였습니다.', sources: [2] },
];
const MADE_UP = { text: '그 결과 대기 시간을 30% 줄였습니다.', sources: [] as number[] };

export function GroundingDemo() {
  const [madeUp, setMadeUp] = useState(true);
  const [citations, setCitations] = useState(true);
  const [checked, setChecked] = useState(false);
  const sentences = madeUp ? [...DRAFT, MADE_UP] : DRAFT;
  const rejected = checked ? sentences.filter(sentence => sentence.sources.length === 0) : [];

  return <Frame title="AI가 쓴 문장을 어디까지 믿을 수 있을까요?"
    hint="초안의 문장마다 근거가 된 확정 경험을 붙였습니다. ‘근거 검사’를 누르면 자료에 없는 사실이 든 문장을 찾아냅니다."
    description="근거 검사의 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="근거 검사 데모" onClick={() => setChecked(false)} disabled={!checked} />}>
    <div className={styles.controls}>
      <button className={`${styles.button} ${styles.primaryButton}`} type="button" onClick={() => setChecked(true)} disabled={checked}>근거 검사</button>
      <label className={styles.toggle}><input type="checkbox" checked={madeUp} onChange={event => { setMadeUp(event.target.checked); setChecked(false); }} />AI가 없는 숫자를 지어냄</label>
      <label className={styles.toggle}><input type="checkbox" checked={citations} onChange={event => setCitations(event.target.checked)} />출처 표시(Citations)</label>
    </div>
    <div className={`${styles.split} ${styles.split3}`}>
      <Window title="AI 초안">
        <div className={styles.doc} style={{ fontSize: 12, lineHeight: 1.8 }}>
          <p style={{ margin: 0 }}>{sentences.map(sentence => <span key={sentence.text}>
            <span className={styles.sentence} data-state={rejected.includes(sentence) ? 'rejected' : undefined}>{sentence.text}</span>
            {citations && sentence.sources.map(source => <span key={source} className={styles.source}>{source + 1}</span>)}{' '}
          </span>)}</p>
        </div>
      </Window>
      <Window title="확정한 경험">
        <ol className={styles.doc} style={{ margin: 0, listStyle: 'none', fontSize: 12 }}>
          {FACTS.map((fact, index) => <li key={fact}><span className={styles.source} style={{ marginLeft: 0, marginRight: 6 }}>{index + 1}</span>{fact}</li>)}
        </ol>
      </Window>
    </div>
    {checked && <p className={styles.notice} role="status" data-tone={rejected.length ? 'error' : 'done'}>
      {rejected.length ? '자료에 없는 사실: ‘30%’. 이 문장을 빼고 초안을 다시 만들어요.' : '모든 문장이 확정한 경험에 근거해요. 미리보기로 보여줄 수 있어요.'}
    </p>}
  </Frame>;
}

/* 6-1. IME 조합 처리 ------------------------------------------------------------------------- */

export function ImeDemo() {
  const [guard, setGuard] = useState(false);
  const [input, setInput] = useState('');
  const [sent, setSent] = useState<{ id: number; text: string }[]>([]);
  const nextId = useRef(0);
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    // keyCode 229 covers Safari, which can report the composing Enter without isComposing.
    if (guard && (event.nativeEvent.isComposing || event.keyCode === 229)) return;
    event.preventDefault();
    const text = event.currentTarget.value;
    if (text.trim()) setSent(list => [...list, { id: nextId.current++, text }]);
    setInput('');
  };

  return <Frame title="한글을 치다가 Enter를 누르면 어떻게 될까요?"
    hint="한글 입력기로 ‘안녕하세요’를 치고, 마지막 글자를 조합하는 중에 바로 Enter를 눌러 보세요. 검사를 끄면 브라우저에 따라 마지막 글자가 입력창에 남거나 따로 한 번 더 전송됩니다."
    description="실제 입력창과 키보드 이벤트로 동작합니다. 보낸 내용은 이 화면에만 표시되고 어디에도 전송하지 않습니다."
    actions={<Restart label="한글 입력 데모" onClick={() => { setSent([]); setInput(''); }} disabled={!sent.length && !input} />}>
    <div className={styles.controls}>
      <label className={styles.toggle}><input type="checkbox" checked={guard} onChange={event => setGuard(event.target.checked)} />조합 중 Enter 막기 (isComposing 검사)</label>
    </div>
    <Window title="AI 대화" note={guard ? '검사 켜짐' : '검사 꺼짐'}>
      <div className={styles.thread} style={{ minHeight: 120 }}>
        {sent.length === 0 && <span className={styles.meta}>보낸 메시지가 여기에 쌓여요</span>}
        {sent.map(message => <div key={message.id} className={styles.bubble} data-role="user">{message.text}</div>)}
      </div>
      <div className={styles.composer}>
        <label className={styles.srOnly} htmlFor="ime-input">메시지 입력</label>
        <textarea id="ime-input" className={styles.input} rows={1} value={input} onChange={event => setInput(event.target.value)} onKeyDown={onKeyDown} placeholder="여기에 한글을 쳐 보세요" />
      </div>
    </Window>
  </Frame>;
}

/* 6-2. Stick-to-bottom · Scroll Lock · Jump to Latest --------------------------------------- */

const LONG_ANSWER = [
  '좋아요. 지금까지 들은 내용을 정리해 볼게요.',
  '외래 채혈실 실습 중이었고, 오전 8시부터 10시 사이에 대기 인원이 20명을 넘었어요.',
  '공복 검사 환자와 일반 환자가 섞여 순서가 자주 엉켰어요.',
  '그래서 선생님께 말씀드리고, 공복 환자를 먼저 안내하는 순서표를 만들어 붙였어요.',
  '이 경험에서 직접 한 일은 문제를 발견하고, 제안하고, 순서표를 만든 것이에요.',
  '결과는 숫자로 기억나지 않으면 비워 둬도 괜찮아요.',
  '마지막으로, 이 경험에서 배운 점을 한 문장으로 말해 줄 수 있나요?',
].join('\n\n');
const SCROLL_CHAR_MS = 28;

export function ScrollDemo() {
  const root = useRef<HTMLElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const [lock, setLock] = useState(true);
  const [unseen, setUnseen] = useState(false);
  const atBottom = useRef(true);
  const lastTop = useRef(0);
  const clock = useDemoClock(root, LONG_ANSWER.length * SCROLL_CHAR_MS);
  const text = typed(LONG_ANSWER, clock.time, SCROLL_CHAR_MS);
  const started = clock.time > 0;

  useLayoutEffect(() => {
    const box = thread.current;
    if (!box || !text) return;
    if (!lock || atBottom.current) box.scrollTop = box.scrollHeight;
    else setUnseen(true);
  }, [text, lock]);

  const onScroll = () => {
    const box = thread.current;
    if (!box) return;
    const below = box.scrollHeight - box.scrollTop - box.clientHeight;
    const movedUp = box.scrollTop < lastTop.current;
    lastTop.current = box.scrollTop;
    // Any move up stops the following; coming back near the end starts it again.
    atBottom.current = movedUp ? below <= 2 : below < 24;
    if (atBottom.current) setUnseen(false);
  };
  const jump = () => {
    const box = thread.current;
    if (!box) return;
    atBottom.current = true;
    setUnseen(false);
    box.scrollTop = box.scrollHeight;
  };
  const start = () => { atBottom.current = true; setUnseen(false); clock.start(); };

  return <Frame rootRef={root} title="긴 답변이 오는 동안 위로 올려 읽으면?"
    hint="재생을 누른 뒤, 답변이 쓰이는 중에 대화창을 위로 스크롤해 보세요. Scroll Lock이 켜져 있으면 읽던 자리가 유지되고 ‘새 답변 보기’ 버튼이 뜹니다."
    description="글자당 0.028초로 정한 설명용 시뮬레이션입니다. 실제 AI를 호출하지 않습니다."
    actions={<Restart label="스크롤 데모" onClick={() => { clock.reset(); setUnseen(false); atBottom.current = true; }} />}>
    <div className={styles.controls}>
      <button className={`${styles.button} ${styles.primaryButton}`} type="button" onClick={start} disabled={clock.running}>{started ? '다시 재생' : '재생'}</button>
      <label className={styles.toggle}><input type="checkbox" checked={lock} onChange={event => { setLock(event.target.checked); setUnseen(false); }} />위로 올리면 따라가기 멈추기 (Scroll Lock)</label>
    </div>
    <Window title="AI 대화" note={clock.running ? '답변 쓰는 중' : undefined}>
      <div className={styles.thread} data-size="tall" ref={thread} onScroll={onScroll} tabIndex={0} aria-label="스크롤할 수 있는 대화">
        <div className={styles.bubble} data-role="assistant">실습에서 직접 해본 일 하나를 이야기해 주세요.</div>
        <div className={styles.bubble} data-role="user">외래 채혈실에서 순서표를 만들었어요</div>
        <div className={styles.bubble} data-role="assistant">그때 대기 인원이나 시간대가 기억나나요?</div>
        <div className={styles.bubble} data-role="user">오전 8시~10시, 20명 넘게요</div>
        {text && <div className={styles.bubble} data-role="assistant">{text}{clock.running && <span className={styles.caret} aria-hidden="true" />}</div>}
        {unseen && lock && <button className={styles.jump} type="button" onClick={jump}>새 답변 보기 ↓</button>}
      </div>
    </Window>
  </Frame>;
}

/* 7. Live Region ----------------------------------------------------------------------------- */

const LIVE_ANSWER = '좋아요. 그때 채혈실은 어떤 상황이었나요? 대기 인원이나 시간대가 기억나면 함께 적어 주세요.';
const LIVE_THINK = 1000;
const WORD_MS = 260;
const LIVE_WORDS = LIVE_ANSWER.split(' ');
const LIVE_END = LIVE_THINK + LIVE_WORDS.length * WORD_MS;

type Announcement = { at: number; text: string };
function announcements(mode: 'every' | 'stage'): Announcement[] {
  if (mode === 'stage') return [
    { at: 0, text: '답변을 생각하고 있어요' },
    { at: LIVE_THINK, text: '답변을 쓰고 있어요' },
    { at: LIVE_END, text: LIVE_ANSWER },
  ];
  return LIVE_WORDS.map((_, index) => ({ at: LIVE_THINK + (index + 1) * WORD_MS, text: LIVE_WORDS.slice(0, index + 1).join(' ') }));
}

export function LiveRegionDemo() {
  const root = useRef<HTMLElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const [mode, setMode] = useState<'every' | 'stage'>('every');
  const clock = useDemoClock(root, LIVE_END);
  const started = clock.time > 0;
  const heard = started ? announcements(mode).filter(item => item.at <= clock.time) : [];
  const words = Math.max(0, Math.floor((clock.time - LIVE_THINK) / WORD_MS));
  const shown = started && clock.time >= LIVE_THINK ? LIVE_WORDS.slice(0, words).join(' ') : '';
  const heardChars = heard.reduce((sum, item) => sum + item.text.length, 0);

  useLayoutEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [heard.length]);

  return <Frame rootRef={root} title="화면 낭독기는 스트리밍을 어떻게 들을까요?"
    hint="같은 답변을 두 방식으로 알립니다. 아래 기록은 화면 낭독기가 읽어 주는 말을 옮긴 것이에요. 글자가 바뀔 때마다 알리면 같은 문장을 몇 번이고 다시 듣게 됩니다."
    description="화면 낭독기 알림을 글로 옮긴 설명용 시뮬레이션입니다. 실제 알림 영역에는 연결하지 않았습니다."
    actions={<Restart label="낭독기 데모" onClick={clock.reset} />}>
    <div className={styles.controls}>
      <button className={`${styles.button} ${styles.primaryButton}`} type="button" onClick={clock.start} disabled={clock.running}>{started ? '다시 재생' : '재생'}</button>
      <div role="radiogroup" aria-label="알림 방식" style={{ display: 'inline-flex', gap: 12 }}>
        <label className={styles.toggle}><input type="radio" name="live-mode" checked={mode === 'every'} disabled={clock.running} onChange={() => { setMode('every'); clock.reset(); }} />글자가 바뀔 때마다</label>
        <label className={styles.toggle}><input type="radio" name="live-mode" checked={mode === 'stage'} disabled={clock.running} onChange={() => { setMode('stage'); clock.reset(); }} />단계와 완성된 답만</label>
      </div>
    </div>
    <div className={styles.split}>
      <Window title="화면">
        <div className={styles.thread} style={{ minHeight: 132 }}>
          {started && <div className={styles.bubble} data-role="user">채혈 실습을 했어요</div>}
          {started && clock.time < LIVE_THINK && <span className={styles.status}><Dots />답변을 생각하고 있어요…</span>}
          {shown && <div className={styles.bubble} data-role="assistant">{shown}</div>}
        </div>
      </Window>
      <div>
        <ol className={styles.log} ref={log} aria-label="화면 낭독기가 읽는 말">
          {heard.length === 0 && <li className={styles.logEmpty}>재생하면 읽어 주는 말이 여기에 쌓여요</li>}
          {heard.map((item, index) => <li key={index}><span>{(item.at / 1000).toFixed(1)}초</span><span>{item.text}</span></li>)}
        </ol>
        <div className={styles.readout}><span>알림 <strong>{heard.length}번</strong></span><span>읽은 글자 <strong>{heardChars}자</strong></span></div>
      </div>
    </div>
  </Frame>;
}
