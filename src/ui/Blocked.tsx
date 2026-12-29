import { Close } from './icons.tsx';
import { Button } from './kit/index.ts';

export function Unsupported({ missing }: { missing: string[] }) {
  return (
    <main className="blocked glow">
      <div className="blocked-text">
        <h1>Offcut can’t run in this browser yet</h1>
        <p>It edits video on your own computer, which needs a few newer browser features. Open this page in a current version of Chrome or Edge on a computer and it should work.</p>
      </div>
      <div className="blocked-list">
        <h2>This browser is missing</h2>
        <ul className="pills">
          {missing.map((item) => (
            <li key={item}>
              <span>
                <Close />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

export function AlreadyOpen() {
  return (
    <main className="blocked glow">
      <div className="blocked-text">
        <h1>Offcut is open in another tab</h1>
        <p>Your project can only be edited in one place at a time. Go back to that tab, or close it and reload this one.</p>
        <Button variant="primary" size="l" onClick={() => location.reload()}>
          Reload
        </Button>
      </div>
    </main>
  );
}
