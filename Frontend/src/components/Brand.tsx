import { Workflow } from 'lucide-react';

export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark"><Workflow size={21} strokeWidth={2.25} aria-hidden="true" /></span>
      <span>Gateway<span className="brand-accent">Lab</span></span>
    </span>
  );
}
