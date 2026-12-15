// Local / container entry point. On Vercel, api/index.js is used instead.
const { app, ensureSchema } = require('./app');

async function start() {
  await ensureSchema();
  const port = process.env.PORT || 4000;
  app.listen(port, () => console.log(`API listening on port ${port}`));
}

start().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
