import { useEffect, useState } from 'react';
import { api } from '../api.js';

function Stat({ label, value }) {
  return (
    <div className="card stat">
      <span>{label}</span>
      <strong>{value ?? '—'}</strong>
    </div>
  );
}

const pct = (v) => `${Math.round(v * 100)}%`;

function ModelQuality({ model }) {
  if (!model) return null;
  const q = model.quality;

  return (
    <div className="card">
      <h2>Model quality</h2>
      {model.method !== 'linear_regression' ? (
        <p className="muted">
          {model.message} Currently {model.samples} student{model.samples === 1 ? ' has' : 's have'} a final score.
        </p>
      ) : !q ? (
        <p className="muted">
          The model is trained on {model.samples} students. At least 10 are needed to measure its accuracy.
        </p>
      ) : (
        <>
          <div className="grid">
            <div className="stat">
              <span>Average error</span>
              <strong>±{q.mae} pts</strong>
            </div>
            <div className="stat">
              <span>Without the model</span>
              <strong>±{q.baseline_mae} pts</strong>
            </div>
            <div className="stat">
              <span>Variance explained (R²)</span>
              <strong>{q.r2 === null ? '—' : pct(q.r2)}</strong>
            </div>
            <div className="stat">
              <span>Correct risk level</span>
              <strong>{pct(q.risk_accuracy)}</strong>
            </div>
          </div>
          <p className="muted">
            Measured with {q.folds}-fold cross-validation on {q.samples} students: each student's score is
            predicted by a model trained without them. "Without the model" is the error from guessing the
            class average for everyone.
          </p>
        </>
      )}
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [model, setModel] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/stats').then(setStats).catch((e) => setError(e.message));
    api('/predict/model').then(setModel).catch(() => {});
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!stats) return <p>Loading...</p>;

  return (
    <section className="stack-lg">
      <div className="grid">
        <Stat label="Students" value={stats.total_students} />
        <Stat label="Average final score" value={stats.avg_final_score} />
        <Stat label="High risk" value={stats.high_risk} />
        <Stat label="Medium risk" value={stats.medium_risk} />
        <Stat label="Low risk" value={stats.low_risk} />
      </div>
      <ModelQuality model={model} />
    </section>
  );
}
