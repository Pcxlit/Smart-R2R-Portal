# RepairFlow

**A right-to-repair portal for laptops.** Describe what's wrong with your laptop, get a repair guide, see how repairable your device is, find a trusted repair shop nearby, and track the repair from drop-off to pickup.

Built by a team of three for the Software Engineering course (UCS503P) at Thapar Institute of Engineering and Technology.

> Heads up: this is a course project. All the shops, users and repairs you see in the demo are made up, and the guide library is small. It's a working prototype, not a production service.

---

## Why we built this

Fixing a laptop is harder than it should be. Once you hand a device to a shop, you usually have no idea what's happening with it. Repair guides are scattered around the internet, parts are hard to trace, and replacing the device often feels easier than repairing it. That adds to e-waste.

RepairFlow tries to put the useful pieces in one place: guides, shops, tracking, and a bit of data on how much e-waste repairs avoid.

## What you can do with it

**If you own a laptop**
- **Ask the repair assistant.** Type a problem in plain words ("laptop fan is loud and it gets very hot") and get an answer based on real repair guides, with the sources listed.
- **Browse repair guides** if you'd rather fix it yourself.
- **Check a device's reparability score** (0 to 10), with a breakdown of why it got that score.
- **Find a shop.** Search verified shops and sort by rating, distance or price.
- **Send a repair request** and get a tracking ID. You can follow the status any time and cancel before the repair starts.
- **Leave a review** after the repair is done.

**If you run a repair shop**
- Register your shop and upload documents for verification.
- Manage incoming jobs and update their status and cost.
- List the parts you stock (one by one or by uploading a CSV).

**If you're the admin**
- Approve or reject shop verifications.
- See usage metrics and the log of assistant queries.

**For everyone**
- An **impact page** showing repairs completed and estimated e-waste avoided.
- In-app notifications when a request changes.

## How it works (the short version)

```
React app  ──►  Backend API (FastAPI + database)  ──►  RAG service (FastAPI + ChromaDB + Gemini)
 :5173               :8001                                     :8000
```

1. **Frontend** – a React app where owners, shops and admins do everything.
2. **Backend** – handles login, shops, requests, parts, notifications, reparability scores and metrics. Uses SQLite by default, or Postgres if you set `DATABASE_URL`.
3. **RAG service** – the part that answers repair questions. It splits the repair guides into chunks, stores them in ChromaDB, finds the ones closest to your question, and (if you've given it a Gemini API key) asks Gemini to write a clear answer from them. Without a key it still works, it just returns the matching guide text instead of a written answer.

### A repair request's life

`Submitted → Accepted → Diagnosing → (Awaiting parts) → In repair → Ready for pickup → Completed`

A shop can also reject a request. The owner can cancel any time before the repair work starts. Each request shows when it was last updated, so you can tell if a status has gone stale.

### How the reparability score works

Each device gets a score out of 10 from four things:

| Part | Max | What it looks at |
|------|-----|------------------|
| Documentation | 4 | How many different fault types have a guide |
| Ease | 3 | How easy the guides are on average |
| Tools | 1 | Fewer specialist tools is better |
| Parts | 2 | Parts in stock at verified shops |

## Tech stack

| Area | Tools |
|------|-------|
| Frontend | React 18, React Router, Vite |
| Backend | FastAPI, SQLAlchemy, JWT auth |
| Database | SQLite (default) or Postgres |
| RAG | ChromaDB, `all-MiniLM-L6-v2` embeddings, Gemini (`gemini-2.5-flash`) |
| Testing and linting | pytest, ruff |
| CI | GitHub Actions |

## Getting started

You'll need **Python 3.11+** and **Node 20+**. The app has three parts, so open three terminals.

### 1. RAG service

```bash
cd code
python -m venv .venv
source .venv/bin/activate        # on Windows: .venv\Scripts\activate
pip install -r requirements.txt
pip install chromadb sentence-transformers google-genai
```

Optional but recommended: create a file called `code/.env` and add your Gemini key.

```
GEMINI_API_KEY=your_key_here
```

Start it:

```bash
uvicorn rag.api:app --reload --port 8000
```

The first start builds the vector store from the guides in `code/data/raw`, so it takes a little while.

### 2. Backend

```bash
cd code/backend
pip install -r requirements.txt
python -m app.seed               # loads demo data
uvicorn app.main:app --reload --port 8001
```

API docs are at http://localhost:8001/docs.

### 3. Frontend

```bash
cd code/web
npm install
npm run dev
```

Open http://localhost:5173.

## Demo accounts

Created by the seed script. For local use only.

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@repairflow.local` | `admin12345` |
| Owner | `owner@repairflow.local` | `owner12345` |
| Shop (verified) | `shop1@repairflow.local` to `shop5@repairflow.local` | `shop12345` |
| Shop (waiting for verification) | `shop6@repairflow.local` | `shop12345` |

To wipe and reseed the data, run `python -m app.seed --reset`.

## Configuration

The backend reads environment variables (or `code/backend/.env`). The defaults are fine for local development.

| Variable | Default | What it does |
|----------|---------|--------------|
| `SECRET_KEY` | a dev placeholder | Signs login tokens. **Change this before deploying.** |
| `DATABASE_URL` | SQLite file in `code/backend` | Point it at Postgres if you want |
| `RAG_URL` | `http://localhost:8000` | Where the RAG service lives |
| `CORS_ORIGINS` | `http://localhost:5173` | Allowed frontend origins, comma-separated |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | see demo accounts | The seeded admin login |
| `EWASTE_KG_PER_LAPTOP` | `2.0` | Assumption behind the e-waste numbers |

The frontend uses `VITE_BACKEND_URL` (dev proxy target) and `VITE_API_URL` (for builds) if your backend isn't on the default port.

## Running the tests

```bash
# Backend
cd code/backend
ruff check app tests
pytest -v

# RAG service
cd code
ruff check rag tests
pytest tests -v

# Frontend build check
cd code/web
npm run build
```

GitHub Actions runs the same checks on every push and pull request to `main`.

## Project structure

```
code/
  backend/        FastAPI backend (routers, services, models, seed data, tests)
  rag/            RAG service (ingestion, embeddings, retrieval, answer generation)
  web/            React frontend
  data/raw/       Repair guide text files (iFixit-style)
  tests/          RAG tests
docs/             UML, DFD and ER diagrams, Gantt chart, test cases
project_proposal/ Project proposal
Prototype/        Prototype report and slides
journal/          Individual team journals
.github/          CI workflows
```

## How we plan to measure it

These come from our project proposal, and the backend has endpoints that compute them from logs:

- **Time to answer:** median of 3 seconds or less for a repair query
- **Request completion rate:** completed repairs vs. cancelled, rejected or abandoned
- **Retrieval relevance:** how often a query returns at least one useful guide or shop
- **User clarity:** average 1 to 5 rating on assistant answers
- **Uptime:** at least 99% during business hours

We haven't run a pilot with real users or shops, so these are targets, not results.

## Known limitations

- Guide coverage is limited to the small set of laptop guides in `code/data/raw`.
- Shops, users and repairs are simulated.
- Notifications are in-app only, with no SMS or email.
- Distance-based shop search depends on the coordinates in the seed data.
- The Docker build step in CI expects a `docker-compose.yml` that isn't in the repo yet.

## Team

| Name | Roll number |
|------|----------|
| Punya Chhabra | 1024030684 |
| Arnav Gupta | 1024030780 |
| Kaushik Jindal | 1024030431 |

Submitted to Dr. Jelani Asif, Thapar Institute of Engineering and Technology.

## License

See the [LICENSE](LICENSE) file.
