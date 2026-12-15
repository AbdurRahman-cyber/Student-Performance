const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { FEATURES, RANGES, MIN_SAMPLES, train, evaluate, crossValidate } = require('../ml/model');

const router = express.Router();
router.use(requireAuth);

async function trainingRows() {
  const { rows } = await db.query(
    `SELECT ${FEATURES.join(', ')}, final_score FROM students WHERE final_score IS NOT NULL ORDER BY id`
  );
  return rows;
}

async function loadModel() {
  return train(await trainingRows());
}

function parseFeatures(body = {}) {
  const features = {};
  for (const [key, [lo, hi]] of Object.entries(RANGES)) {
    const v = Number(body[key]);
    if (!Number.isFinite(v) || v < lo || v > hi) {
      return { error: `${key} must be a number between ${lo} and ${hi}` };
    }
    features[key] = v;
  }
  return { features };
}

// Model summary (weights are in standardized units)
router.get('/model', async (req, res, next) => {
  try {
    const rows = await trainingRows();
    const model = train(rows);
    if (!model) {
      return res.json({
        method: 'heuristic',
        samples: rows.length,
        message: `Need at least ${MIN_SAMPLES} students with final scores to train the regression model.`,
      });
    }
    res.json({
      method: 'linear_regression',
      samples: model.samples,
      features: FEATURES.map((f, i) => ({ feature: f, weight: Number(model.weights[i].toFixed(4)) })),
      quality: crossValidate(rows),
    });
  } catch (err) {
    next(err);
  }
});

// What-if prediction from raw inputs (not stored)
router.post('/', async (req, res, next) => {
  try {
    const { features, error } = parseFeatures(req.body);
    if (error) return res.status(400).json({ error });
    const model = await loadModel();
    res.json(evaluate(model, features));
  } catch (err) {
    next(err);
  }
});

// Predict for a stored student and save the result
router.post('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });

    const { rows } = await db.query(
      `SELECT ${FEATURES.join(', ')} FROM students WHERE id=$1`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Student not found' });

    const model = await loadModel();
    const result = evaluate(model, rows[0]);

    await db.query(
      'INSERT INTO predictions (student_id, predicted_score, risk_level) VALUES ($1,$2,$3)',
      [id, result.predicted_score, result.risk_level]
    );
    res.json({ student_id: id, ...result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
