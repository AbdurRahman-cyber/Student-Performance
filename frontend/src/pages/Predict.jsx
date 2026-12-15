import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Explanation from '../components/Explanation.jsx';

const FIELDS = [
  ['attendance_pct', 'Attendance %'],
  ['study_hours_per_week', 'Study hours / week'],
  ['previous_gpa', 'Previous GPA (0-4)'],
  ['assignments_completed_pct', 'Assignments completed %'],
];
const LIMITS = {
  attendance_pct: { min: 0, max: 100 },
  study_hours_per_week: { min: 0, max: 168 },
  previous_gpa: { min: 0, max: 4 },
  assignments_completed_pct: { min: 0, max: 100 },
  final_score: { min: 0, max: 100 },
  name: { maxLength: 120 },
  roll_number: { maxLength: 50 },
};
const EMPTY = Object.fromEntries(FIELDS.map(([key]) => [key, '']));

export default function Predict() {
  const [form, setForm] = useState(EMPTY);
  const [result, setResult] = useState(null);
  const [model, setModel] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/predict/model').then(setModel).catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      setResult(await api('/predict', { method: 'POST', body: form }));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="grid-2">
      <div className="card">
        <h2>What-if prediction</h2>
        <form className="form-grid" onSubmit={submit}>
          {FIELDS.map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                step="any"
                {...LIMITS[key]}
                required
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
          <button type="submit">Predict</button>
        </form>
        {error && <p className="error">{error}</p>}
      </div>

      <div className="card">
        <h2>Result</h2>
        {result ? (
          <>
            <p className="big">{result.predicted_score}%</p>
            <span className={`risk ${result.risk_level.toLowerCase()}`}>{result.risk_level} risk</span>
            <p className="muted">
              Method:{' '}
              {result.method === 'linear_regression'
                ? `linear regression trained on ${result.trained_samples} students`
                : 'heuristic (not enough training data yet)'}
            </p>
            <Explanation result={result} />
          </>
        ) : (
          <p className="muted">Enter values to see a prediction.</p>
        )}

        {model?.features && (
          <details>
            <summary>Model weights (standardized)</summary>
            <ul>
              {model.features.map((f) => (
                <li key={f.feature}>{f.feature}: {f.weight}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}
