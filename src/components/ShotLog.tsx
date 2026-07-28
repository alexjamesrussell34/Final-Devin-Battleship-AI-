import type { LogEntry } from '../state/gameReducer';

export function ShotLog({ entries }: { readonly entries: readonly LogEntry[] }) {
  const recent = [...entries].reverse().slice(0, 40);
  return (
    <section className="log" aria-live="polite">
      <h3>Shot log</h3>
      {recent.length === 0 ? (
        <p className="log-empty">No shots fired yet.</p>
      ) : (
        <ol>
          {recent.map((entry, index) => (
            <li key={`${entries.length - index}`} className={`log-${entry.side}`}>
              {entry.text}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
