import type { ReactNode } from "react";
import { X } from "lucide-react";

type ModalProps = {
  eyebrow: string;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
  className?: string;
};

/** Accessible dialog shell shared by the academic module forms. */
export default function Modal({ eyebrow, title, description, onClose, children, footer, className }: ModalProps) {
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={className ? `modal ${className}` : "modal"} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-head">
        <div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
      </div>
      <div className="modal-body">
        {description && <p className="modal-description">{description}</p>}
        {children}
      </div>
      <div className="modal-actions">{footer}</div>
    </div>
  </div>;
}
