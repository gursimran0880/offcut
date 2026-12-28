import { useEffect, useRef, type ReactNode } from 'react';
import { useEditor, type FileQuestion } from '../state/store.ts';
import { SHORTCUTS } from './shortcuts.ts';

export function Dialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current!.showModal(), []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

export function ConfirmDialog(props: { title: string; body: ReactNode; action: string; onClose(yes: boolean): void }) {
  return (
    <Dialog title={props.title} onClose={() => props.onClose(false)}>
      <div className="dialog-text">{props.body}</div>
      <div className="dialog-actions">
        <button className="quiet" onClick={() => props.onClose(false)}>
          Cancel
        </button>
        <button className="primary" onClick={() => props.onClose(true)}>
          {props.action}
        </button>
      </div>
    </Dialog>
  );
}

export const FileQuestionDialog = ({ question }: { question: FileQuestion }) => (
  <ConfirmDialog
    title="This video may be slow to edit"
    action="Add it anyway"
    onClose={question.answer}
    body={
      <>
        <p>
          <strong>{question.name}</strong>
        </p>
        <ul>
          {question.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </>
    }
  />
);

export function ShortcutsDialog() {
  const close = () => useEditor.setState({ dialog: null });
  return (
    <Dialog title="Keyboard shortcuts" onClose={close}>
      <dl className="shortcuts">
        {SHORTCUTS.map(([keys, action]) => (
          <div key={action}>
            <dt>{action}</dt>
            <dd>{keys}</dd>
          </div>
        ))}
      </dl>
      <div className="dialog-actions">
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </Dialog>
  );
}
