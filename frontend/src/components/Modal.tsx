import { useEffect, useId, useRef, type ReactNode } from "react";

interface Props {
  title: string;
  onClose: () => void; // also called for the Escape key
  children: ReactNode;
}

/** Native <dialog>, so focus trapping and Escape come for free. */
export function Modal({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // React decides when the dialog disappears
        onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl p-6 text-ink shadow-2xl backdrop:bg-ink/60 sm:p-8"
    >
      <h2 id={titleId} className="font-display text-2xl font-bold break-words">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
