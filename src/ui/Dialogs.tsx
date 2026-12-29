import type { ReactNode } from 'react';
import { useEditor, type FileQuestion } from '../state/store.ts';
import { Button, Dialog, DialogActions, Keys } from './kit/index.ts';
import { SHORTCUTS } from './shortcuts.ts';

export function ConfirmDialog(props: { title: string; body: ReactNode; action: string; onClose(yes: boolean): void }) {
  return (
    <Dialog title={props.title} onClose={() => props.onClose(false)}>
      <div className="dialog-text">{props.body}</div>
      <DialogActions>
        <Button onClick={() => props.onClose(false)}>Cancel</Button>
        <Button variant="primary" onClick={() => props.onClose(true)}>
          {props.action}
        </Button>
      </DialogActions>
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
            <dd>
              <Keys>{keys}</Keys>
            </dd>
          </div>
        ))}
      </dl>
      <DialogActions>
        <Button variant="primary" onClick={close}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
