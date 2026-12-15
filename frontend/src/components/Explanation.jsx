// Shows how much each input pushed a prediction up or down.
const fmt = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;

export default function Explanation({ result }) {
  const ex = result?.explanation;
  if (!ex) return null;
  const regression = result.method === 'linear_regression';
  const max = Math.max(...ex.contributions.map((c) => Math.abs(c.points)), 1);

  return (
    <div className="explain">
      <h3>Why this score?</h3>
      <p className="muted">
        {regression
          ? `Starts from the class average of ${ex.baseline.toFixed(1)} points. Each factor adds or removes points depending on how this student compares with the class.`
          : 'Not enough students with final scores to train the model yet, so the score is a weighted sum of the four factors.'}
      </p>
      <ul className="contrib">
        {ex.contributions.map((c) => {
          const width = `${(Math.abs(c.points) / max) * (regression ? 50 : 100)}%`;
          const up = c.points >= 0;
          return (
            <li key={c.feature}>
              <span className="contrib-label">
                {c.label}
                <small>
                  {c.value}
                  {c.average !== null && ` (avg ${c.average})`}
                </small>
              </span>
              <span className={`contrib-track ${regression ? 'centered' : ''}`}>
                <span
                  className={`contrib-bar ${up ? 'up' : 'down'}`}
                  style={regression
                    ? { width, [up ? 'left' : 'right']: '50%' }
                    : { width, left: 0 }}
                />
              </span>
              <span className={`contrib-points ${up ? 'up' : 'down'}`}>{fmt(c.points)}</span>
            </li>
          );
        })}
      </ul>
      <p className="muted">
        = {result.predicted_score} predicted
        {ex.clamped && ' (limited to the 0–100 range)'}
      </p>
    </div>
  );
}
