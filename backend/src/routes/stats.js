const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const totals = await db.query(
      'SELECT COUNT(*)::int AS total_students, ROUND(AVG(final_score), 2) AS avg_final_score FROM students'
    );
    // Latest prediction per student
    const risks = await db.query(
      `SELECT risk_level, COUNT(*)::int AS count FROM (
         SELECT DISTINCT ON (student_id) student_id, risk_level
         FROM predictions ORDER BY student_id, created_at DESC
       ) latest GROUP BY risk_level`
    );
    const byRisk = Object.fromEntries(risks.rows.map((r) => [r.risk_level, r.count]));

    res.json({
      total_students: totals.rows[0].total_students,
      avg_final_score: totals.rows[0].avg_final_score === null ? null : Number(totals.rows[0].avg_final_score),
      high_risk: byRisk.High || 0,
      medium_risk: byRisk.Medium || 0,
      low_risk: byRisk.Low || 0,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
