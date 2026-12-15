const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { RANGES } = require('../ml/model');

const router = express.Router();
router.use(requireAuth);

const FIELDS = [
  'name', 'roll_number', 'attendance_pct', 'study_hours_per_week',
  'previous_gpa', 'assignments_completed_pct', 'final_score',
];
const LIST_COLUMNS = `id, name, roll_number, attendance_pct, study_hours_per_week,
  previous_gpa, assignments_completed_pct, final_score`;

function clean(body = {}) {
  const out = {};
  for (const f of FIELDS) {
    let v = body[f];
    if (typeof v === 'string') v = v.trim();
    out[f] = v === '' || v === undefined || v === null ? null : v;
  }
  return out;
}

const inRange = (v, lo, hi) => Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi;

function validate(s) {
  if (!s.name || !s.roll_number) return 'Name and roll number are required';
  if (String(s.name).length > 120) return 'Name must be at most 120 characters';
  if (String(s.roll_number).length > 50) return 'Roll number must be at most 50 characters';
  for (const [f, [lo, hi]] of Object.entries(RANGES)) {
    if (s[f] === null || !inRange(s[f], lo, hi)) return `${f} must be a number between ${lo} and ${hi}`;
  }
  if (s.final_score !== null && !inRange(s.final_score, 0, 100)) return 'final_score must be a number between 0 and 100';
  return null;
}

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await db.query(`SELECT ${LIST_COLUMNS} FROM students ORDER BY created_at DESC`);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const s = clean(req.body);
    const error = validate(s);
    if (error) return res.status(400).json({ error });

    const { rows } = await db.query(
      `INSERT INTO students (name, roll_number, attendance_pct, study_hours_per_week,
         previous_gpa, assignments_completed_pct, final_score, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${LIST_COLUMNS}`,
      [s.name, s.roll_number, s.attendance_pct, s.study_hours_per_week,
       s.previous_gpa, s.assignments_completed_pct, s.final_score, req.user.id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Roll number already exists' });
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });

    const s = clean(req.body);
    const error = validate(s);
    if (error) return res.status(400).json({ error });

    const { rows } = await db.query(
      `UPDATE students SET name=$1, roll_number=$2, attendance_pct=$3, study_hours_per_week=$4,
         previous_gpa=$5, assignments_completed_pct=$6, final_score=$7
       WHERE id=$8 RETURNING ${LIST_COLUMNS}`,
      [s.name, s.roll_number, s.attendance_pct, s.study_hours_per_week,
       s.previous_gpa, s.assignments_completed_pct, s.final_score, id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Student not found' });
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Roll number already exists' });
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
    const { rowCount } = await db.query('DELETE FROM students WHERE id=$1', [id]);
    if (!rowCount) return res.status(404).json({ error: 'Student not found' });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
