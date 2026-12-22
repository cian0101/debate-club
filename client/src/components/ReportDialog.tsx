import { useEffect, useRef, useState } from 'react';
import type { ReportReason } from '@shared';
import { Button } from './Button';

const REASONS: Record<ReportReason, string> = {
  hate: 'Hate speech',
  harassment: 'Harassment or threats',
  sexual: 'Sexual content',
  spam: 'Spam or advertising',
  other: 'Something else',
};

interface Props {
  debateOver: boolean;
  onReport: (reason: ReportReason) => void;
  onBlock: () => void;
  onClose: () => void;
}

export function ReportDialog({ debateOver, onReport, onBlock, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const andLeave = debateOver ? '' : ' and leave';

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="report-title"
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-lg p-0 backdrop:bg-ink/60"
    >
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (reason) onReport(reason);
        }}
      >
        <h2 id="report-title" className="wide text-xl font-bold">
          Report or block
        </h2>
        <p className="text-sm text-muted">
          Either way you won't be matched with them again. A report also sends us your most recent
          messages with each other.
        </p>
        <fieldset className="flex flex-col">
          <legend className="sr-only">What happened?</legend>
          {Object.entries(REASONS).map(([value, label]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="reason"
                value={value}
                checked={reason === value}
                onChange={() => setReason(value as ReportReason)}
                className="size-4 accent-ink"
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-col gap-2">
          <Button look="danger" type="submit" disabled={!reason}>
            Report{andLeave}
          </Button>
          <Button onClick={onBlock}>Block{andLeave}</Button>
          <Button look="quiet" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </dialog>
  );
}
