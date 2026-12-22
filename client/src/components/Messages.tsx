import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Choice, Identity } from '@shared';
import type { LocalMessage } from '../hooks/state';
import { Flag } from './Flag';
import { IdentityCard } from './IdentityCard';

interface Props {
  messages: LocalMessage[];
  opponentName: string;
  youCode: string;
  opponent: Identity;
  /** Set when you were matched for disagreeing about the daily question. */
  votes: { you: Choice; opponent: Choice } | null;
  opponentTyping: boolean;
  canRetry: boolean;
  onRetry: (key: string, text: string) => void;
}

const NEAR_BOTTOM_PX = 80;

export function Messages({
  messages,
  opponentName,
  youCode,
  opponent,
  votes,
  opponentTyping,
  canRetry,
  onRetry,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [unread, setUnread] = useState(false);
  const last = messages.at(-1);

  const toBottom = () => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
    following.current = true;
    setUnread(false);
  };

  // Follow the conversation, but never pull someone away from what they scrolled up to read.
  useLayoutEffect(() => {
    if (following.current || last?.state === 'sending') toBottom();
    else if (last?.author === 'opponent') setUnread(true);
  }, [last?.key, last?.state]);

  useLayoutEffect(() => {
    if (following.current) toBottom();
  }, [opponentTyping]);

  // The visible area shrinks when a phone keyboard opens or a banner appears.
  useEffect(() => {
    const observer = new ResizeObserver(() => following.current && toBottom());
    observer.observe(scroller.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          following.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
          if (following.current) setUnread(false);
        }}
        // Tapping the conversation puts the keyboard away, as in any messaging app.
        onPointerUp={(e) => {
          if (e.pointerType === 'touch') (document.activeElement as HTMLElement | null)?.blur();
        }}
        className="relative h-full overflow-y-auto overscroll-contain"
      >
        <div className="flex min-h-full flex-col justify-end gap-2 px-3 pt-4 pb-1 lg:px-6 short:pt-2">
          <div className="mb-3 flex flex-col gap-3 bg-white p-4 short:hidden">
            <IdentityCard identity={opponent} />
            {opponent.location && (
              <p className="text-sm text-muted">
                Detected location is where their connection appears to be. It isn't their nationality.
              </p>
            )}
            <p className="font-bold">
              {votes
                ? `You said ${votes.you === 'yes' ? 'Yes' : 'No'}. They said ${votes.opponent === 'yes' ? 'Yes' : 'No'}. Go.`
                : 'The floor is open. Make your case.'}
            </p>
          </div>
          <div role="log" aria-label="Conversation" className="flex flex-col gap-1.5">
            {messages.map((m, i) => (
              <Message
                key={m.key}
                message={m}
                // One flag per turn, not per message.
                flag={
                  m.author === 'system' || messages[i - 1]?.author === m.author
                    ? null
                    : m.author === 'you'
                      ? youCode
                      : opponent.country.code
                }
                canRetry={canRetry}
                onRetry={onRetry}
              />
            ))}
          </div>
          <p className="h-6 text-sm text-muted" aria-live="polite">
            {opponentTyping && `${opponentName} is typing…`}
          </p>
        </div>
      </div>
      {unread && (
        <button
          type="button"
          onClick={toBottom}
          className="absolute bottom-3 left-1/2 min-h-10 -translate-x-1/2 rounded-sm bg-black px-4 text-sm font-bold text-white"
        >
          New message
        </button>
      )}
    </div>
  );
}

function Message({
  message: { key, author, text, state, error },
  flag,
  canRetry,
  onRetry,
}: { message: LocalMessage; flag: string | null } & Pick<Props, 'canRetry' | 'onRetry'>) {
  if (author === 'system') {
    return <p className="my-3 text-center text-sm font-bold">{text}</p>;
  }
  const mine = author === 'you';
  return (
    <div className={`flex gap-2 ${mine ? 'flex-row-reverse' : ''} ${flag ? 'mt-2 first:mt-0' : ''}`}>
      <span className={`w-7 shrink-0 pt-2 ${mine ? 'max-sm:hidden' : ''}`}>
        {flag && <Flag code={flag} className="aspect-[4/3] w-7 text-sm ring-1 ring-black/20" />}
      </span>
      <div className={`flex max-w-[84%] min-w-0 sm:max-w-[80%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
        <p
          className={`rounded-sm px-3.5 py-2 leading-normal wrap-anywhere whitespace-pre-wrap ${
            mine ? 'bg-black text-white' : 'bg-white'
          } ${state === 'failed' ? 'opacity-50' : ''}`}
        >
          <span className="sr-only">{mine ? 'You: ' : 'Opponent: '}</span>
          {text}
        </p>
        {state === 'failed' && (
          <p className="mt-1 text-sm font-medium">
            {error}{' '}
            {canRetry && !/allowed/.test(error ?? '') && (
              <button type="button" onClick={() => onRetry(key, text)} className="font-bold underline">
                Send again
              </button>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
