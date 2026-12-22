import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A dialog that sits in the middle of a large screen, and at the bottom of a phone. */
export function Sheet({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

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
      aria-label={title}
      className="m-auto max-h-[92dvh] w-[min(28rem,100vw)] max-w-none rounded-sm p-0 backdrop:bg-black/70 max-sm:mb-0 max-sm:w-full"
    >
      <div className="flex max-h-[92dvh] flex-col gap-4 p-5 max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <h2 className="headline text-4xl">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
