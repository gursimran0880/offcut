export function Unsupported({ missing }: { missing: string[] }) {
  return (
    <main className="blocked">
      <h1>Offcut can’t run in this browser yet</h1>
      <p>It edits video on your own computer, which needs a few newer browser features. This browser is missing:</p>
      <ul>
        {missing.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p>Open this page in a current version of Chrome or Edge on a computer and it should work.</p>
    </main>
  );
}

export function AlreadyOpen() {
  return (
    <main className="blocked">
      <h1>Offcut is open in another tab</h1>
      <p>Your project can only be edited in one place at a time. Go back to that tab, or close it and reload this one.</p>
      <button className="primary" onClick={() => location.reload()}>
        Reload
      </button>
    </main>
  );
}
