import '@fontsource-variable/archivo/wght.css';
import './ui/styles.css';
import { createRoot } from 'react-dom/client';
import { checkSupport } from './engine/support.ts';
import { start } from './state/actions.ts';
import { App } from './ui/App.tsx';
import { AlreadyOpen, Unsupported } from './ui/Blocked.tsx';

const root = createRoot(document.getElementById('root')!);

/** Two tabs would overwrite each other's project, so only one may hold it. */
function claimProject(): Promise<boolean> {
  return new Promise((resolve) => {
    void navigator.locks.request('offcut-project', { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      // Held until the tab closes.
      return lock && new Promise(() => {});
    });
  });
}

const support = await checkSupport();
if (!support.ok) root.render(<Unsupported missing={support.missing} />);
else if (!(await claimProject())) root.render(<AlreadyOpen />);
else {
  const loading = start();
  root.render(<App untested={support.untested} loading={loading} />);
}
