// Adds demo students so the regression model has data to train on.
// Usage: npm run seed            (adds students; existing SEED-* roll numbers are skipped)
//        npm run seed -- --reset (removes previously seeded students first)
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('./db');

const COUNT = 40;
const FIRST = ['Ayesha', 'Bilal', 'Sara', 'Hamza', 'Fatima', 'Usman', 'Zainab', 'Ali', 'Maryam', 'Omar',
  'Hira', 'Ahmed', 'Noor', 'Hassan', 'Iqra', 'Daniyal', 'Amna', 'Faisal', 'Laiba', 'Saad'];
const LAST = ['Khan', 'Ahmed', 'Malik', 'Shah', 'Hussain', 'Raza', 'Iqbal', 'Qureshi', 'Butt', 'Siddiqui'];

// Small deterministic PRNG so every run produces the same students.
let state = 42;
function rand() {
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;
}
function normal(mean, sd) {
  const u = 1 - rand();
  const v = rand();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

function makeStudent(i) {
  // A hidden "ability" drives all features so they are realistically correlated.
  const ability = normal(0, 1);
  const attendance = clamp(normal(80 + 9 * ability, 8), 35, 100);
  const hours = clamp(normal(12 + 4 * ability, 3.5), 1, 40);
  const gpa = clamp(normal(2.9 + 0.5 * ability, 0.35), 1.0, 4.0);
  const assignments = clamp(normal(78 + 10 * ability, 9), 20, 100);
  const final = clamp(
    -12 + 0.3 * attendance + 0.9 * hours + 8 * gpa + 0.25 * assignments + normal(0, 4),
    10, 100
  );
  return {
    name: `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`,
    roll_number: `SEED-${String(i + 1).padStart(3, '0')}`,
    attendance_pct: r1(attendance),
    study_hours_per_week: r1(hours),
    previous_gpa: r2(gpa),
    assignments_completed_pct: r1(assignments),
    // Leave a few without a final score so there are students to predict for.
    final_score: i % 8 === 7 ? null : r1(final),
  };
}

async function main() {
  await db.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  if (process.argv.includes('--reset')) {
    const { rowCount } = await db.query("DELETE FROM students WHERE roll_number LIKE 'SEED-%'");
    console.log(`Removed ${rowCount} seeded students`);
  }
  let added = 0;
  for (let i = 0; i < COUNT; i++) {
    const s = makeStudent(i);
    const { rowCount } = await db.query(
      `INSERT INTO students (name, roll_number, attendance_pct, study_hours_per_week,
         previous_gpa, assignments_completed_pct, final_score)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (roll_number) DO NOTHING`,
      [s.name, s.roll_number, s.attendance_pct, s.study_hours_per_week,
       s.previous_gpa, s.assignments_completed_pct, s.final_score]
    );
    added += rowCount;
  }
  console.log(`Added ${added} students (${COUNT - added} already existed)`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => db.pool.end());
