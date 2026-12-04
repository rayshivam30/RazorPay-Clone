import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function ModalPortal({ children, label, onClose }: { children: ReactNode; label: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <dialog ref={dialogRef} className="overlay-dialog" aria-label={label}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      {children}
    </dialog>,
    document.body,
  );
}
