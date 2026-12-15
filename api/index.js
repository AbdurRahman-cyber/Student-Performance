// Vercel serverless entry: every /api/* and /health request is routed here (see vercel.json).
module.exports = require('../backend/src/app').app;
