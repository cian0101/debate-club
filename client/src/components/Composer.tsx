import { useEffect, useRef, useState } from 'react';
import { MAX_MESSAGE_LENGTH } from '@shared';
import { Button } from './Button';

interface Props {
  connected: boolean;
  onSend: (text: string) => void;
  onTyping: (typing: boolean) => void;
}

const RENEW_MS = 2000;
const IDLE_MS = 3000;
const SHOW_COUNT_BELOW = 100;

export function Composer({ connected, onSend, onTyping }: Props) {
  const [text, setText] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const lastSignal = useRef(0);
  const idleTimer = useRef<number>(undefined);
  const remaining = MAX_MESSAGE_LENGTH - text.length;

  const stopTyping = () => {
    window.clearTimeout(idleTimer.current);
    if (lastSignal.current) onTyping(false);
    lastSignal.current = 0;
  };

  useEffect(() => {
    // Not on touch screens, where it would open the keyboard over the question.
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus();
    return () => window.clearTimeout(idleTimer.current);
  }, []);

  const change = (value: string) => {
    setText(value);
    if (!value.trim()) return stopTyping();
    if (Date.now() - lastSignal.current > RENEW_MS) {
      lastSignal.current = Date.now();
      onTyping(true);
    }
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(stopTyping, IDLE_MS);
  };

  const submit = () => {
    if (!connected || !text.trim()) return;
    onSend(text.trim());
    setText('');
    stopTyping();
    input.current?.focus();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="mx-auto flex w-full max-w-3xl items-end gap-2 px-3 py-3 sm:px-6"
    >
      <div className="relative flex-1">
        <textarea
          ref={input}
          value={text}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          enterKeyHint="send"
          aria-label="Your message"
          placeholder={connected ? 'Make your argument' : 'Reconnecting…'}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            submit();
          }}
          className="block field-sizing-content max-h-32 min-h-11 w-full resize-none rounded-md border border-ink/30 bg-white px-3 py-2.5 text-base leading-snug placeholder:text-muted"
        />
        {remaining < SHOW_COUNT_BELOW && (
          <span className="absolute right-2 bottom-1 text-xs text-muted">{remaining}</span>
        )}
      </div>
      <Button look="primary" type="submit" disabled={!connected || !text.trim()}>
        Send
      </Button>
    </form>
  );
}
