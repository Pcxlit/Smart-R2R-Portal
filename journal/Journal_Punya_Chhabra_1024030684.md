# WEEKLY PROGRESS JOURNAL
### *Repair Flow – Right-to-Repair Assistant & Reparability Portal*

**Name:** Punya Chhabra 

**Roll No:** 1024030684 

**Course:** UCS503P (Software Engineering)

**Team:** Punya Chhabra, Arnav Gupta, Kaushik Jindal

## Week 1 (Aug 3 - Aug 9): Project Ideation & Team Meetings
- Formed the project team for the UCS503P Software Engineering course.
- Held team meetings and discussions to brainstorm project ideas around the right-to-repair movement and the growing e-waste problem.
- Prepared the initial pitch presentation introducing the project idea and problem statement.

## Week 2 (Aug 10 - Aug 16): Project Proposal Drafting
- Held further discussions to refine the problem statement and the proposed solution.
- Contributed to drafting the full project proposal, with a focus on scoping the RAG (Retrieval-Augmented Generation) module for laptop repair guidance.

## Week 3 (Aug 17 - Aug 23): RAG Module Setup & Design
- Researched RAG pipeline approaches suited to retrieving laptop repair guides and documentation.
- Defined the ingestion and chunking strategy to be used for repair guide documents.

## Week 4 (Aug 24 - Aug 30): Ingestion, Chunking & Embedding Pipeline
- Implemented the document ingestion pipeline, including chunking and embedding generation.
- Created two placeholder repair guide documents (hinge repair, battery replacement) to test the pipeline.

## Week 5 & Week 6 (Aug 31 - Sep 12): Retrieval, Evaluation Metrics & CI/CD
- Implemented the retrieval module on top of ChromaDB, returning relevant chunks for a given repair query.
- Set up a GitHub Actions CI workflow running ruff linting and pytest to satisfy the proposal's CI/CD and testing commitments.

## Week 7 (Sep 13 - Sep 20): Corpus Scaling via iFixit API
- Built `ifixit_source.py` to pull additional laptop repair guides from the iFixit API and grow the corpus beyond the two placeholder guides.
- Fixed CI/CD pipeline issues caused by the project's subfolder restructuring, including updating the working-directory setting in the CI workflow.

## Week 8 & Week 9 (Sep 21 - Oct 3): Retrieval Calibration
- Built `calibrate.py` to determine the maximum retrieval distance (similarity threshold) at which the RAG system should still attempt to answer a query.

## Week 10 (Oct 4 - Oct 10): API Layer Setup
- Built `api.py` to expose the RAG pipeline through an API layer.

## Week 11 (Oct 11 - Oct 17): Answer Generation & LLM Integration
- Implemented `generate.py` and configured the LLM API key to complete the answer-generation step of the pipeline.

## Week 12 (Oct 18 - Oct 24): RAG Strategy Evaluation
- Compared naive RAG against hybrid search for the project's corpus and confirmed naive RAG remains sufficient for the current scope.
- Built `evaluate.py` to evaluate the RAG pipeline's retrieval and answer quality.

## Week 13 (Oct 25 - Oct 31): GitHub Pages Documentation & Updates
- Updated progress on the project's GitHub Pages site.

## Week 14 (Nov 1 - Nov 7): Backend Continuous Integration Pipeline
- Built a dedicated continuous integration (CI) pipeline for the backend service to automate linting, testing, and build checks independently of the RAG module.

## Week 15 & Week 16 (Nov 8 - Nov 21): Backend Development & Integration
- Developed core backend endpoints, request handling, and service logic to connect the API layer with the frontend portal and rag.
- Implemented error handling, input validation, and structured response formatting across backend routes.

## Week 17 (Nov 22 - Nov 29): System Optimization, Dockerization & Staging CD Scripts
- Optimized system performance, reducing query latency and streamlining resource usage across the backend and retrieval pipeline.
- Containerized the application using Docker to ensure consistent runtime environments across development and staging.
- Built continuous deployment (CD) scripts enabling single-command deployment of the software to the staging machine.
