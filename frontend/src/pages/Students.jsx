import { Fragment, useEffect, useState } from 'react';
import { api } from '../api.js';
import Explanation from '../components/Explanation.jsx';

const FIELDS = [
  ['name', 'Name', 'text'],
  ['roll_number', 'Roll number', 'text'],
  ['attendance_pct', 'Attendance %', 'number'],
  ['study_hours_per_week', 'Study hours / week', 'number'],
  ['previous_gpa', 'Previous GPA (0-4)', 'number'],
  ['assignments_completed_pct', 'Assignments completed %', 'number'],
  ['final_score', 'Final score % (optional)', 'number'],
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
const COLUMNS = 9;

export default function Students() {
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [predictions, setPredictions] = useState({});
  const [openId, setOpenId] = useState(null);
  const [error, setError] = useState('');

  async function load() {
    try {
      setStudents(await api('/students'));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, []);

  function startEdit(s) {
    setError('');
    setEditingId(s.id);
    setForm(Object.fromEntries(FIELDS.map(([key]) => [key, s[key] ?? ''])));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function save(e) {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await api(`/students/${editingId}`, { method: 'PUT', body: form });
        // The old prediction no longer matches the edited values.
        setPredictions(({ [editingId]: _, ...rest }) => rest);
        if (openId === editingId) setOpenId(null);
      } else {
        await api('/students', { method: 'POST', body: form });
      }
      cancelEdit();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this student?')) return;
    try {
      await api(`/students/${id}`, { method: 'DELETE' });
      if (editingId === id) cancelEdit();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function predict(id) {
    try {
      const result = await api(`/predict/${id}`, { method: 'POST' });
      setPredictions((p) => ({ ...p, [id]: result }));
      setOpenId(id);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="stack-lg">
      <div className="card">
        <h2>{editingId ? 'Edit student' : 'Add student'}</h2>
        <form className="form-grid" onSubmit={save}>
          {FIELDS.map(([key, label, type]) => (
            <label key={key}>
              {label}
              <input
                type={type}
                step="any"
                {...LIMITS[key]}
                value={form[key]}
                required={key !== 'final_score'}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
          <div className="form-actions">
            <button type="submit">{editingId ? 'Save changes' : 'Add student'}</button>
            {editingId && (
              <button type="button" className="secondary" onClick={cancelEdit}>Cancel</button>
            )}
          </div>
        </form>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="card">
        <h2>Students ({students.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Roll</th><th>Attendance</th><th>Study h/wk</th>
                <th>GPA</th><th>Assignments</th><th>Final</th><th>Prediction</th><th></th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const p = predictions[s.id];
                const open = openId === s.id && p;
                return (
                  <Fragment key={s.id}>
                    <tr className={editingId === s.id ? 'editing' : undefined}>
                      <td>{s.name}</td>
                      <td>{s.roll_number}</td>
                      <td>{s.attendance_pct}</td>
                      <td>{s.study_hours_per_week}</td>
                      <td>{s.previous_gpa}</td>
                      <td>{s.assignments_completed_pct}</td>
                      <td>{s.final_score ?? '—'}</td>
                      <td>
                        {p ? (
                          <button
                            className={`risk ${p.risk_level.toLowerCase()}`}
                            title={open ? 'Hide explanation' : 'Show why'}
                            aria-expanded={Boolean(open)}
                            onClick={() => setOpenId(open ? null : s.id)}
                          >
                            {p.predicted_score} ({p.risk_level}) {open ? '▴' : '▾'}
                          </button>
                        ) : (
                          <button className="small" onClick={() => predict(s.id)}>Predict</button>
                        )}
                      </td>
                      <td>
                        <div className="actions">
                          <button className="small secondary" onClick={() => startEdit(s)}>Edit</button>
                          <button className="small danger" onClick={() => remove(s.id)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                    {open && (
                      <tr>
                        <td className="detail" colSpan={COLUMNS}>
                          <Explanation result={p} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
