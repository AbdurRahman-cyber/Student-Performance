// Linear regression (gradient descent with L2 regularization) on standardized features.
// Falls back to a transparent weighted heuristic when there is too little training data.

const FEATURES = ['attendance_pct', 'study_hours_per_week', 'previous_gpa', 'assignments_completed_pct'];
const MIN_SAMPLES = 5;

// Valid input ranges, shared by the student and predict routes.
const RANGES = {
  attendance_pct: [0, 100],
  study_hours_per_week: [0, 168],
  previous_gpa: [0, 4],
  assignments_completed_pct: [0, 100],
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const toVector = (obj) => FEATURES.map((f) => Number(obj[f]));

function train(rows) {
  if (rows.length < MIN_SAMPLES) return null;

  const X = rows.map(toVector);
  const y = rows.map((r) => Number(r.final_score));
  const n = X.length;
  const d = FEATURES.length;

  const means = Array(d).fill(0);
  const stds = Array(d).fill(0);
  for (let j = 0; j < d; j++) {
    means[j] = X.reduce((s, r) => s + r[j], 0) / n;
    const variance = X.reduce((s, r) => s + (r[j] - means[j]) ** 2, 0) / n;
    stds[j] = Math.sqrt(variance) || 1;
  }

  const Z = X.map((r) => r.map((v, j) => (v - means[j]) / stds[j]));
  const intercept = y.reduce((a, b) => a + b, 0) / n;

  const weights = Array(d).fill(0);
  const lr = 0.1;
  const lambda = 0.01;
  const iterations = 3000;

  for (let it = 0; it < iterations; it++) {
    const grad = Array(d).fill(0);
    for (let i = 0; i < n; i++) {
      let pred = intercept;
      for (let j = 0; j < d; j++) pred += weights[j] * Z[i][j];
      const err = pred - y[i];
      for (let j = 0; j < d; j++) grad[j] += err * Z[i][j];
    }
    for (let j = 0; j < d; j++) {
      weights[j] -= lr * (grad[j] / n + lambda * weights[j]);
    }
  }

  return { weights, intercept, means, stds, samples: n };
}

const LABELS = {
  attendance_pct: 'Attendance',
  study_hours_per_week: 'Study hours',
  previous_gpa: 'Previous GPA',
  assignments_completed_pct: 'Assignments',
};
const round2 = (v) => Math.round(v * 100) / 100;

// Returns the predicted score plus how much each feature pushed it up or down.
// Regression: baseline is the average final score of the training students and each
// contribution is weight * standardized value (points above/below that average).
// Heuristic: baseline is 0 and each contribution is that feature's weighted share.
function evaluate(model, features) {
  const x = toVector(features);
  let baseline;
  let parts;
  let method;

  if (model) {
    baseline = model.intercept;
    parts = x.map((v, j) => model.weights[j] * ((v - model.means[j]) / model.stds[j]));
    method = 'linear_regression';
  } else {
    // attendance 30%, study hours 20%, previous GPA 25%, assignments 25%
    baseline = 0;
    parts = [
      0.3 * x[0],
      0.2 * clamp((x[1] / 20) * 100, 0, 100),
      0.25 * ((x[2] / 4) * 100),
      0.25 * x[3],
    ];
    method = 'heuristic';
  }

  const raw = baseline + parts.reduce((a, b) => a + b, 0);
  const score = clamp(round2(raw), 0, 100);
  const risk_level = riskOf(score);

  const contributions = FEATURES.map((f, j) => ({
    feature: f,
    label: LABELS[f],
    value: x[j],
    average: model ? round2(model.means[j]) : null,
    points: round2(parts[j]),
  })).sort((a, b) => Math.abs(b.points) - Math.abs(a.points));

  return {
    predicted_score: score,
    risk_level,
    method,
    trained_samples: model ? model.samples : 0,
    explanation: { baseline: round2(baseline), contributions, clamped: score !== round2(raw) },
  };
}

const riskOf = (score) => (score < 50 ? 'High' : score < 65 ? 'Medium' : 'Low');

// k-fold cross-validation: each student is predicted by a model that never saw them,
// so these numbers show how well the model does on new students.
function crossValidate(rows, k = 5) {
  if (rows.length < MIN_SAMPLES * 2) return null;
  const folds = Math.min(k, rows.length);
  const actual = [];
  const predicted = [];

  for (let f = 0; f < folds; f++) {
    const trainRows = rows.filter((_, i) => i % folds !== f);
    const testRows = rows.filter((_, i) => i % folds === f);
    const model = train(trainRows);
    const trainMean = trainRows.reduce((s, r) => s + Number(r.final_score), 0) / trainRows.length;
    for (const r of testRows) {
      actual.push({ score: Number(r.final_score), naive: trainMean });
      predicted.push(evaluate(model, r).predicted_score);
    }
  }

  const n = actual.length;
  const errors = actual.map((a, i) => predicted[i] - a.score);
  const mae = errors.reduce((s, e) => s + Math.abs(e), 0) / n;
  const rmse = Math.sqrt(errors.reduce((s, e) => s + e * e, 0) / n);
  const mean = actual.reduce((s, a) => s + a.score, 0) / n;
  const ssTot = actual.reduce((s, a) => s + (a.score - mean) ** 2, 0);
  const ssRes = errors.reduce((s, e) => s + e * e, 0);
  const naiveMae = actual.reduce((s, a) => s + Math.abs(a.naive - a.score), 0) / n;
  const riskHits = actual.filter((a, i) => riskOf(a.score) === riskOf(predicted[i])).length;

  return {
    folds,
    samples: n,
    mae: round2(mae),
    rmse: round2(rmse),
    r2: ssTot ? round2(1 - ssRes / ssTot) : null,
    baseline_mae: round2(naiveMae),
    risk_accuracy: round2(riskHits / n),
  };
}

module.exports = { FEATURES, RANGES, MIN_SAMPLES, train, evaluate, crossValidate };
