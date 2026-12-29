import { useEffect, useRef, type ReactNode } from 'react';

interface DialogProps {
  title: string;
  onClose(): void;
  children: ReactNode;
  /** A picture side by side with the content, over the glow. Makes the dialog wide. */
  art?: ReactNode;
  /** 'l' gives a grid of things room. */
  size?: 'l';
}

/** Always modal. Escape calls `onClose`; nothing closes it by accident. */
export function Dialog({ title, onClose, children, art, size }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current!.showModal(), []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={title}
      data-size={size}
      data-wide={art !== undefined || undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {art !== undefined && <div className="dialog-art glow">{art}</div>}
      <div className="dialog-main">
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

/** The row of buttons that ends a dialog. The main action goes last. */
export const DialogActions = ({ children }: { children: ReactNode }) => <div className="dialog-actions">{children}</div>;
