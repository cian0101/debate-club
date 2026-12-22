import { useState } from 'react';
import type { ReportReason } from '@shared';
import { Button } from './Button';
import { Sheet } from './Sheet';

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
  const [reason, setReason] = useState<ReportReason | null>(null);
  const andLeave = debateOver ? '' : ' and leave';

  return (
    <Sheet title="Report or block" onClose={onClose}>
      <form
        className="flex flex-col gap-4 overflow-y-auto"
        onSubmit={(e) => {
          e.preventDefault();
          if (reason) onReport(reason);
        }}
      >
        <p className="text-sm text-muted">
          Either way you won't be matched with them again this visit. A report also sends us your most
          recent messages with each other. No other chats are kept.
        </p>
        <fieldset className="flex flex-col">
          <legend className="sr-only">What happened?</legend>
          {Object.entries(REASONS).map(([value, label]) => (
            <label key={value} className="flex min-h-12 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="reason"
                value={value}
                checked={reason === value}
                onChange={() => setReason(value as ReportReason)}
                className="size-5 accent-black"
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-col gap-2">
          <Button look="primary" type="submit" disabled={!reason} className="min-h-12">
            Report{andLeave}
          </Button>
          <Button onClick={onBlock} className="min-h-12">Block{andLeave}</Button>
          <Button look="quiet" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
