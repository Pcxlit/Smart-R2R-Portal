# RepairFlow: Right-to-Repair Assistant & Reparability Portal
### A RAG-Powered Repair Guide, Verified Shop Directory, Repair Tracker and Sustainability Dashboard

[![Backend](https://img.shields.io/badge/Backend-FastAPI%20%2F%20Python-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Database](https://img.shields.io/badge/Database-SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Frontend](https://img.shields.io/badge/Frontend-HTML%20%2F%20CSS%20%2F%20JavaScript-E34F26?style=flat-square&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![RAG](https://img.shields.io/badge/RAG-ChromaDB%20%2B%20sentence--transformers-8FA83A?style=flat-square)](https://www.trychroma.com/)
[![CI](https://img.shields.io/badge/CI-GitHub%20Actions%20(ruff%20%2B%20pytest)-2088FF?style=flat-square&logo=githubactions&logoColor=white)](https://github.com/features/actions)
[![Institution](https://img.shields.io/badge/TIET-UCS503P%20Software%20Engineering-crimson?style=flat-square)](https://www.thapar.edu/)

---

## Overview

When a device breaks, owners rarely know how repairable it is, where to find a trustworthy shop, or what is happening to the device once it is dropped off. Independent repair shops, on the other side, struggle to find documentation and to show customers that they are reliable. Slow, opaque and expensive repairs push people towards buying new devices, which adds to e-waste.

**RepairFlow** is a web platform that connects device owners, independent repair shops and a platform admin around one repair workflow:

1. The owner describes a device or fault and gets its **reparability profile**, a **repair guide**, an **answer generated from real repair guides (RAG)**, and the **best verified shops**.
2. The owner sends a **repair request** to a shop and receives a tracking ID such as `R-1042`.
3. The shop confirms the request and updates the status and cost until the repair is closed.
4. Every closed repair is written to a **sustainability log**, and the dashboard shows repairs completed and e-waste diverted.

Shops are not listed until an **admin verifies** the documents they submit.

---

## Key Features

- **Search and guides:** A query such as "cracked phone screen" returns the matched device profile with a reparability score and parts availability, a curated repair guide, retrieved guide text, and the top three verified shops (shops that repair that kind of device come first).
- **Retrieval-augmented answers:** Repair guides are chunked, embedded locally with `all-MiniLM-L6-v2` and stored in ChromaDB. A lightweight TF-IDF retriever is the default so the project runs without heavy installs. An LLM writes the final answer when an API key is set, and every answer lists the guides it came from.
- **Verified shop directory:** Shops register with documents and stay `pending` until an admin approves or rejects them. Owners sort verified shops by rating, distance or price.
- **Repair request tracking:** Status moves forward only: `Submitted`, `Confirmed`, `In progress`, `Ready`, `Closed`. Each request stores a "last updated" time, and a request with no update for more than 48 hours is flagged as stale.
- **Sustainability dashboard:** Repairs completed, e-waste diverted (1.8 kg per closed repair, a planning estimate), a monthly chart, median time-to-answer, retrieval relevance rate and request completion rate.
- **Role-based accounts:** Device owner, repair shop staff and platform admin, with PBKDF2 password hashing and signed, expiring login tokens.
- **Interactive API documentation:** Every endpoint can be tried in the browser at `/docs`.
- **Built-in demo data:** Demo accounts, shops, devices and repair requests are loaded on first start for evaluation.

---

## System Architecture

RepairFlow follows the three-tier architecture from the proposal (frontend, backend API, database) with the RAG module as a separate component:

```mermaid
flowchart TD
    subgraph Client["Frontend (HTML / CSS / JavaScript)"]
        Owner["Owner: Search & Guides, Shop Directory, My Repairs"]
        Staff["Shop Staff: Shop Console"]
        Admin["Admin: Shop Verification Queue"]
        Impact["Impact Dashboard"]
    end

    subgraph API["Backend API (FastAPI)"]
        Auth["Auth and Roles"]
        Search["Search"]
        Shops["Shops and Verification"]
        Requests["Repair Requests"]
        ImpactAPI["Impact Totals"]
    end

    subgraph Services["Business Logic (services)"]
        Rules["Status rules, stale check, e-waste log"]
    end

    subgraph RAG["RAG Module"]
        Ingest["Ingest and chunk guides (data/raw)"]
        Retriever["Retriever: TF-IDF (default) or ChromaDB"]
        LLM["LLM answer generation (optional)"]
    end

    DB[("SQLite Database")]

    Owner & Staff & Admin & Impact -->|"REST / JSON"| Auth
    Owner --> Search
    Auth --> Rules
    Search --> Rules
    Shops --> Rules
    Requests --> Rules
    ImpactAPI --> Rules
    Rules --> DB
    Search --> Retriever
    Ingest --> Retriever
    Retriever --> LLM
```

The same design is documented as UML and data diagrams in the [`docs`](docs/) folder: use case, activity, class, sequence, collaboration and deployment diagrams, the ER diagram and DFD levels 0, 1 and 2.

### Class model

| Class | Main attributes | Operations |
| :--- | :--- | :--- |
| `User` | userId, name, email, role | register(), login() |
| `Shop` | shopId, name, rating, price, distance, verificationStatus | submitDocuments(), approve(), reject() |
| `Device` | deviceId, modelName, category, reparabilityScore, partsAvailability | getReparabilityScore() |
| `RepairRequest` | requestId, fault, status, cost, lastUpdated | create(), confirm(), updateStatus(), close(), isStale() |
| `DocumentationGuide` | docId, title, body, source | retrieveGuide() |
| `SustainabilityLog` | logId, ewasteDivertedKg, loggedAt | addEntry(), getTotals() |

---

## Evaluation Metrics and Prototype Results

The proposal defines the metrics below. The table shows the target and what the prototype measures or reports today.

| Metric | Target (proposal) | Prototype result | How it is measured |
| :--- | :--- | :--- | :--- |
| **Time-to-answer (TTA)** | Median 3 s or less | **About 5 ms** for a search on a local run with the default retriever | Server-side timestamp logged for every query and reported by `GET /api/impact` |
| **Retrieval relevance rate** | Share of queries that return a useful guide or shop | Reported live on the dashboard | Each search is logged as found or not found |
| **Request completion rate** | Share of requests completed | Reported live on the dashboard | Closed requests divided by all requests |
| **Test case pass rate** | All documented cases pass | **15 of 15 passed** | Test cases in `docs/RepairFlow_Test_Cases.pdf` |
| **User clarity (1 to 5 rating)** | Pilot survey | Not measured in the prototype | Needs a user pilot |
| **Uptime during business hours** | 99% or higher | Not measured in the prototype | Needs a deployed pilot |

The TTA figure is for the default TF-IDF retriever on a local machine. With ChromaDB embeddings or an LLM answer the time will be higher and should be measured again on the deployment.

---

## Repository Structure

```text
Smart-R2R-Portal/
├── .github/workflows/                  # CI: ruff linting and pytest on every push
├── code/                               # Application code
│   ├── backend/                        # FastAPI app, database, business logic, API tests
│   ├── web/                            # Frontend pages (HTML, CSS, JavaScript)
│   ├── rag/                            # RAG pipeline: ingest, chunk, embed, retrieve, generate
│   ├── data/raw/                       # Repair guide corpus
│   ├── tests/                          # Retrieval and ingestion tests
│   └── requirements.txt                # Python dependencies
├── docs/                               # Design documents and GitHub Pages site
│   ├── RepairFlow_UseCase_Diagram.pdf
│   ├── RepairFlow_Activity_Diagram.pdf
│   ├── RepairFlow_DFD_Diagrams_lvl_0,1,2.pdf
│   ├── RepairFlow_ER_Diagram.pdf
│   ├── RepairFlow_Class_Diagram.pdf
│   ├── RepairFlow_Sequence_Diagram.pdf
│   ├── RepairFlow_Collaboration_Diagram.pdf
│   ├── RepairFlow_Deployment_Diagram.pdf
│   ├── RepairFlow_Test_Cases.pdf       # 15 executed test cases
│   ├── RepairFlow_Gantt_Chart.pdf      # Project schedule
│   ├── SmartR2R_GuideAndReparabilityPortal.pptx   # Presentation
│   └── index.html, style.css, script.js           # Project website
├── journal/                            # Weekly progress journals of the team
├── project_proposal/                   # Proposal (PDF and LaTeX source)
├── Prototype/                          # Click-through prototype and mid-semester report
├── LICENSE
└── README.md
```

---

## Project Deliverables

| Deliverable | Description | Access |
| :--- | :--- | :--- |
| **Project proposal** | Goal, problem statement, solution approach, evaluation criteria, scalability, risks | [Proposal PDF](project_proposal/Repair_Flow.pdf), [LaTeX source](project_proposal/RepairFlow_Project_Proposal_.tex) |
| **Presentation** | Pitch deck covering motivation, problem and proposed solution | [Presentation](docs/SmartR2R_GuideAndReparabilityPortal.pptx) |
| **Mid-semester prototype and report** | Click-through prototype of the client layer and the evaluation report | [Prototype report](Prototype/RepairFlow_Prototype_Report.pdf) |
| **Use case diagram** | Device owner, shop staff and admin with their use cases | [Use case PDF](docs/RepairFlow_UseCase_Diagram.pdf) |
| **Activity diagram** | End-to-end repair workflow with owner, system and shop staff swimlanes | [Activity PDF](docs/RepairFlow_Activity_Diagram.pdf) |
| **Data flow diagrams** | Level 0 context, Level 1 processes, Level 2 repair-request workflow | [DFD PDF](docs/RepairFlow_DFD_Diagrams_lvl_0,1,2.pdf) |
| **ER diagram** | Users, shops, devices, repair requests, documentation and sustainability logs | [ER PDF](docs/RepairFlow_ER_Diagram.pdf) |
| **UML class diagram** | Six classes with attributes, operations, named associations and multiplicities | [Class PDF](docs/RepairFlow_Class_Diagram.pdf) |
| **UML sequence diagram** | Repair workflow between owner, platform, RAG assistant, LLM API, database and shop staff | [Sequence PDF](docs/RepairFlow_Sequence_Diagram.pdf) |
| **UML collaboration diagram** | The same 21 interactions as numbered messages between objects | [Collaboration PDF](docs/RepairFlow_Collaboration_Diagram.pdf) |
| **UML deployment diagram** | Client device, application server, database server and external LLM API | [Deployment PDF](docs/RepairFlow_Deployment_Diagram.pdf) |
| **Test cases** | 15 executed test cases with expected result, actual result and status | [Test cases PDF](docs/RepairFlow_Test_Cases.pdf) |
| **Gantt chart** | 18-week schedule in six phases with assigned team members | [Gantt PDF](docs/RepairFlow_Gantt_Chart.pdf) |
| **Journals** | Weekly progress journals | [journal](journal/) |

---

## Getting Started

### 1. Prerequisites

- **Python:** 3.10 or higher
- **pip:** to install the dependencies
- **Git:** to clone the repository

### 2. Run the Portal Locally

```bash
# 1. Clone the repository
git clone https://github.com/Pcxlit/Smart-R2R-Portal.git
cd Smart-R2R-Portal

# 2. Go to the code directory
cd code

# 3. Install the dependencies
pip install -r requirements.txt

# 4. Start the application
uvicorn backend.app.main:app --reload
```

Then open:

- **Website:** `http://localhost:8000`
- **Interactive API documentation:** `http://localhost:8000/docs`

The first start creates the SQLite database, loads the device profiles and guides, and adds demo data. Delete the database file to reset everything.

### 3. Demo Accounts

These accounts exist only as development data. The password for all of them is `Demo@1234`.

| Email | Role | What it can do |
| :--- | :--- | :--- |
| `owner@repairflow.test` | Device owner | Search, send repair requests, track them |
| `shop@repairflow.test` | Shop staff (Circuit & Sole Repairs) | Update status and cost of requests sent to its shop |
| `kaithal@repairflow.test` | Shop staff (Kaithal Fix-It Bench) | Same, for its own shop |
| `admin@repairflow.test` | Platform admin | Approve or reject new shops, update any request |

### 4. Demonstrating the Core Use Cases

1. **Search and guide:** On the Search page, enter `cracked phone screen`. The portal shows the phone reparability score, the repair guide and the three best verified shops. A query that matches nothing, such as `quantum toaster`, shows that no guide was found instead of an unrelated one.
2. **Repair request and tracking:** Sign in as the owner, choose a shop and submit a fault to get a tracking ID. Sign in as `shop@repairflow.test`, move the request to `Confirmed`, `In progress`, `Ready` and finally `Closed`. Moving a status backwards is rejected.
3. **Sustainability dashboard:** Close a request and open the Impact Dashboard. The repairs completed count goes up by one and the e-waste diverted total by 1.8 kg.
4. **Shop verification:** Register a new shop with documents. It does not appear in the directory. Sign in as the admin, approve it, and it appears.
5. **Stale request flag:** Sign in as the owner. Request `R-1038` has had no update for 52 hours and is flagged as stale.

### 5. Optional Settings

| Environment variable | Purpose |
| :--- | :--- |
| `REPAIRFLOW_SECRET` | Key used to sign login tokens. Set a long random value before deploying |
| `REPAIRFLOW_SEED_DEMO=0` | Start with an empty database (no demo users, shops or requests) |
| `REPAIRFLOW_RETRIEVER=chroma` | Use the ChromaDB and sentence-transformers store instead of the default TF-IDF retriever |
| `GEMINI_API_KEY` | Let the RAG module write answers with an LLM. Without it, the best guide excerpts are shown |

---

## API Overview

| Method and path | Who | Purpose |
| :--- | :--- | :--- |
| `POST /api/search` | Anyone | Device profile, reparability score, guide, answer and top three shops |
| `GET /api/shops` | Anyone | Verified shop directory (`q`, `sort=rating`, `distance` or `price`) |
| `POST /api/shops/register` | Anyone | A shop submits documents and stays `pending` until approved |
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Anyone / signed in | Accounts and login |
| `POST /api/requests` | Owner | New repair request with status `Submitted` |
| `GET /api/requests` | Signed in | Owner: own requests. Shop: its requests. Admin: all requests |
| `PATCH /api/requests/{id}` | The shop of that request, admin | Move the status forward and set the cost. `Closed` writes the e-waste log |
| `GET /api/admin/shops?status=pending` | Admin | Shop verification queue |
| `POST /api/admin/shops/{id}/approve` and `/reject` | Admin | Verify or reject a shop |
| `GET /api/impact` | Anyone | Repairs completed, e-waste diverted, monthly chart and evaluation figures |

---

## Testing

### Automated tests

```bash
cd code/backend
pytest tests -v
```

The tests cover the business logic, the HTTP API (using FastAPI's `TestClient`) and the retrieval module. GitHub Actions runs `ruff` and `pytest` on every push.

### Documented test cases

Fifteen test cases were executed on the full-stack portal. All passed. The full table with test data, steps, expected and actual results is in [`docs/RepairFlow_Test_Cases.pdf`](docs/RepairFlow_Test_Cases.pdf).

| ID | Module | Scenario | Type | Result |
| :--- | :--- | :--- | :--- | :--- |
| RF-AUTH-001 | Accounts & Login | Register a new owner and use the issued token | Positive | Pass |
| RF-AUTH-002 | Accounts & Login | Reject a duplicate email or a short password | Boundary | Pass |
| RF-AUTH-003 | Accounts & Login | Reject login with a wrong password | Negative | Pass |
| RF-SEARCH-001 | Search & Guides | Reparability profile, guide and best shops for a fault | Positive | Pass |
| RF-SEARCH-002 | Search & Guides | Reject an empty search | Negative | Pass |
| RF-SEARCH-003 | Search & Guides | No guide shown when nothing matches | Boundary | Pass |
| RF-SHOP-001 | Shop Directory | Verified shops only, sorted by distance | Positive | Pass |
| RF-SHOP-002 | Shop Directory | New shop stays pending until approved | Positive | Pass |
| RF-ADMIN-001 | Admin Verification | Admin approves a pending shop | Positive | Pass |
| RF-ADMIN-002 | Admin Verification | Non-admin accounts blocked from verification | Security | Pass |
| RF-REQ-001 | Repair Requests | Owner submits a request to a verified shop | Positive | Pass |
| RF-REQ-002 | Repair Requests | Status moves forward only, other shops blocked | Negative | Pass |
| RF-REQ-003 | Repair Requests | Request not updated for over 48 hours is flagged stale | Boundary | Pass |
| RF-REQ-004 | Repair Requests | Closing a request logs e-waste diverted and locks it | Positive | Pass |
| RF-SEC-001 | Security | Missing, forged and tampered tokens rejected | Security | Pass |

---

## Design Notes

- **Retrieval.** By default a small TF-IDF index over `data/raw` is used so nothing heavy has to be installed. Set `REPAIRFLOW_RETRIEVER=chroma` to use the ChromaDB store. The ingested guides are laptop guides, so retrieved guide text appears for laptop questions, while other devices show their curated guide.
- **Shop distance** is a stored value per shop, as in the prototype. Real distance would need the user's location and shop coordinates.
- **Verification documents** are names or links typed by the shop. File upload can be added later.
- **E-waste figure** is a planning estimate of 1.8 kg per closed repair. The demo data adds four earlier months of sample repairs so that the chart has history. These are not real repairs.
- **Security.** Passwords are hashed with PBKDF2 and login tokens are HMAC-signed and expire after 12 hours. Set `REPAIRFLOW_SECRET` and restrict the allowed origins before a public deployment.

---

## Project Schedule

The project followed an 18-week schedule in six phases. The full chart is in [`docs/RepairFlow_Gantt_Chart.pdf`](docs/RepairFlow_Gantt_Chart.pdf).

| Phase | Work |
| :--- | :--- |
| 1. Proposal and planning | Team formation, project topic, pitch deck, proposal |
| 2. System design and diagrams | Use case, DFD, ER and activity diagrams, diagram alignment, Gantt chart |
| 3. Coding and RAG module | RAG prototype, CI/CD pipeline, extended RAG, click-through prototype |
| 4. Mid-semester evaluation | Evaluation report and prototype review, next-phase planning |
| 5. UML modeling and test cases | Class, sequence, collaboration and deployment diagrams, first test cases |
| 6. Full-stack implementation and final delivery | Backend, frontend, final testing, report, finalisation |

---

## Authors and Team Information

This project is developed as part of **UCS503P: Software Engineering** at **Thapar Institute of Engineering and Technology (TIET), Patiala**, submitted to **Dr. Jelani Asif**.

| Name | Roll Number | Main contribution |
| :--- | :--- | :--- |
| **Punya Chhabra** | `1024030684` | RAG module, CI/CD pipeline, backend |
| **Arnav Gupta** | `1024030780` | DFD and ER diagrams, prototype, backend, frontend, test cases |
| **Kaushik Jindal** | `1024030431` | Use case, activity and UML diagrams, test cases, frontend, final report |

---

<p align="center">
  <b>RepairFlow</b> | Right-to-Repair Assistant & Reparability Portal | UCS503P Software Engineering
</p>
