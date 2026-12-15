# Cloud-Based Student Performance Prediction System

React.js frontend, Node.js (Express) API, PostgreSQL database.

## Features
- Register / login with JWT authentication
- Add, edit, list and delete student records
- Predict a student's final score and risk level (High / Medium / Low)
- Every prediction explains itself: how many points each factor (attendance, study hours, GPA, assignments) added or removed compared with the class average
- Predictions use a linear regression model trained on stored students that have a final score. With fewer than 5 such students, a transparent weighted heuristic is used instead.
- Dashboard with totals, average score, risk distribution and model accuracy (5-fold cross-validation: average error, R², risk-level accuracy)
- Input ranges are checked on every save, and login/register is limited to 20 attempts per IP per 15 minutes
- Fully containerized with Docker Compose for local runs and cloud deployment

## Run locally with Docker
```bash
docker compose up --build
```
- Frontend: http://localhost:8080
- API health: http://localhost:4000/health

## Run without Docker
1. Start PostgreSQL and create a database named `student_perf`.
2. Backend:
   ```bash
   cd backend
   cp .env.example .env     # edit DATABASE_URL and JWT_SECRET
   npm install
   npm run dev
   ```
   The schema in `src/schema.sql` is applied automatically at startup.

   Optional: load 40 demo students (35 with final scores) so the regression model trains right away:
   ```bash
   npm run seed             # safe to re-run; existing SEED-* students are skipped
   npm run seed -- --reset  # delete the demo students and recreate them
   ```
3. Frontend (in a second terminal):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:5173. The Vite dev server proxies `/api` to `http://localhost:4000`.

## API summary
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | /api/auth/register | No | Create account, returns token |
| POST | /api/auth/login | No | Login, returns token |
| GET | /api/students | Yes | List students |
| POST | /api/students | Yes | Add student |
| PUT | /api/students/:id | Yes | Update student |
| DELETE | /api/students/:id | Yes | Delete student |
| POST | /api/predict/:id | Yes | Predict and store a student's result |
| POST | /api/predict | Yes | What-if prediction from raw features (not stored) |
| GET | /api/predict/model | Yes | Model type, sample count, weights and cross-validated accuracy |
| GET | /api/stats | Yes | Dashboard statistics |
| GET | /health | No | Health check for cloud load balancers |

## Deploying to Vercel (free)
The frontend is served as a static site and the Express API runs as one serverless function
(`api/index.js`), both on the same URL. `vercel.json` holds the build settings. The database is a
free hosted PostgreSQL on [Neon](https://neon.tech).

1. **Database:** create a free Neon project and copy its connection string
   (`postgresql://...neon.tech/neondb?sslmode=require`). The pooled connection (host containing
   `-pooler`) is best for serverless.
2. **Load demo data** into it from your machine (optional):
   ```bash
   cd backend
   DATABASE_URL='<neon connection string>' DB_SSL=true npm run seed
   ```
3. **Deploy:** either push the project to GitHub and import it at vercel.com/new, or run
   `npx vercel` in the project folder. Keep the root directory as the project root, not `frontend`.
4. **Environment variables** (Vercel → Project → Settings → Environment Variables):
   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the Neon connection string |
   | `DB_SSL` | `true` |
   | `JWT_SECRET` | a long random string (`openssl rand -hex 32`) |
   | `TRUST_PROXY` | `1` |

   Then redeploy so the variables take effect. The tables are created on the first request.
5. Check `https://<your-app>.vercel.app/health` returns `{"status":"ok"}`.

## Deploying to other clouds
- **Database:** use a managed PostgreSQL service (AWS RDS, Google Cloud SQL, Azure Database for PostgreSQL, Supabase, Neon). Set `DATABASE_URL` and `DB_SSL=true`.
- **Backend:** deploy the `backend` folder as a container (AWS ECS/App Runner, Google Cloud Run, Azure Container Apps, Render, Railway). Set `DATABASE_URL`, `JWT_SECRET` (long random value), `CORS_ORIGIN` (your frontend URL) and `PORT`.
- **Frontend:** build with `VITE_API_URL=https://your-api-domain/api npm run build` and host `dist/` on a static host (S3 + CloudFront, Netlify, Vercel), or use the included Dockerfile.

## Notes
- All authenticated users share one student dataset. Scope records per user by filtering on `created_by` if you need multi-tenant isolation.
- The model retrains on each prediction request. For large datasets, cache the trained model with a short TTL.
- Change `JWT_SECRET` and the database password before any real deployment.
- The login rate limit is kept in memory per API instance. Behind a load balancer set `TRUST_PROXY=1`; with several instances, move the counts to a shared store such as Redis.
