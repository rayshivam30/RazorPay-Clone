import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { ModalPortal } from './ModalPortal';

export function RecordDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <ModalPortal label={title} onClose={onClose}>
      <div className="record-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <section className="record-dialog">
          <header><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={20} /></button></header>
          <div className="record-body">{children}</div>
        </section>
      </div>
    </ModalPortal>
  );
}
