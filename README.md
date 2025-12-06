Minimal Multi-DB template (Postgres + Mongo + Backend + Frontend)

How to run (requires Docker and Docker Compose):
1. cd multi_db_minimal
2. docker compose up --build

Services:
- Postgres: port 5432
- MongoDB: port 27017
- Backend: port 4000
- Frontend (Vite): port 5173

Notes:
- Backend initializes SQL schema and seeds Mongo collections on first run.
- Frontend talks to backend via http://localhost:4000 (VITE_API_BASE)
