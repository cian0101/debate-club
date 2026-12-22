import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LocalMessage } from '../hooks/state';

interface Props {
  messages: LocalMessage[];
  opponentName: string;
  opponentTyping: boolean;
  canRetry: boolean;
  onRetry: (key: string, text: string) => void;
}

const NEAR_BOTTOM_PX = 80;

export function Messages({ messages, opponentName, opponentTyping, canRetry, onRetry }: Props) {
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
        className="relative h-full overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end gap-2 px-3 py-4 sm:px-6">
          <div role="log" aria-label="Conversation" className="flex flex-col gap-2">
            {messages.length === 0 && (
              <p className="py-6 text-center text-muted">The floor is open. Make your case.</p>
            )}
            {messages.map((m) => (
              <Message key={m.key} message={m} canRetry={canRetry} onRetry={onRetry} />
            ))}
          </div>
          <p className="h-5 text-sm text-muted" aria-live="polite">
            {opponentTyping && `${opponentName} is typing…`}
          </p>
        </div>
      </div>
      {unread && (
        <button
          type="button"
          onClick={toBottom}
          className="absolute bottom-3 left-1/2 min-h-10 -translate-x-1/2 rounded-full bg-ink px-4 text-sm font-semibold text-white shadow-lg"
        >
          New message
        </button>
      )}
    </div>
  );
}

function Message({
  message: { key, author, text, state, error },
  canRetry,
  onRetry,
}: { message: LocalMessage } & Pick<Props, 'canRetry' | 'onRetry'>) {
  if (author === 'system') {
    return <p className="my-2 text-center text-sm font-medium text-muted">{text}</p>;
  }
  const mine = author === 'you';
  return (
    <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      <p
        className={`max-w-[85%] rounded-lg px-3.5 py-2 leading-normal wrap-anywhere whitespace-pre-wrap sm:max-w-[75%] ${
          mine ? 'bg-you text-white' : 'border border-line bg-white'
        } ${state === 'failed' ? 'opacity-60' : ''}`}
      >
        <span className="sr-only">{mine ? 'You: ' : 'Opponent: '}</span>
        {text}
      </p>
      {state === 'failed' && (
        <p className="mt-1 text-sm text-them">
          {error}{' '}
          {canRetry && (
            <button type="button" onClick={() => onRetry(key, text)} className="font-semibold underline">
              Send again
            </button>
          )}
        </p>
      )}
    </div>
  );
}
