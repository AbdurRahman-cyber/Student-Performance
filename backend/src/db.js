const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // DB_SSL=true for hosted databases (Neon, RDS, ...). Otherwise sslmode in DATABASE_URL decides.
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  // Each serverless instance handles one request at a time, so it needs few connections.
  max: Number(process.env.PG_POOL_MAX) || (process.env.VERCEL ? 2 : 10),
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
