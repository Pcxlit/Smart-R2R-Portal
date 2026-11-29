# Weekly Progress Journal — Kaushik Jindal (Roll No: 1024030431)

**Project Name:** Repair Flow – Right-to-Repair Assistant & Reparability Portal  
**Course:** UCS503P (Software Engineering)  
**Team:** Punya Chhabra, Arnav Gupta, Kaushik Jindal

---

## Week 1 (Aug 3 - Aug 9): Project Ideation & Team Meetings
- Formed the project team for the UCS503P Software Engineering course.
- Held team meetings and discussions to brainstorm project ideas around the right-to-repair movement and the growing e-waste problem.
- Prepared the initial pitch presentation introducing the project idea and problem statement.

## Week 2 (Aug 10 - Aug 16): Project Proposal Drafting
- Held further discussions to refine the problem statement and the proposed solution.
- Drafted and finalized the full project proposal (proposed solution, solution approach, evaluation criteria, scalability, and risk mitigations) and prepared its LaTeX version for submission.

## Week 3 (Aug 17 - Aug 23): Use Case Diagram & Data Flow Diagrams
- Designed the use case diagram covering all three user roles: device owner, repair shop staff, and platform admin.
- Designed the data-flow diagrams for the platform: the context-level diagram (Level 0) and Level 1.

## Week 4 (Aug 24 - Aug 30): Entity-Relationship & Activity Diagrams.
- Designed the activity diagram for the end-to-end repair workflow across the device owner, the system, and repair shop staff.

## Week 5 & Week 6 (Aug 31 - Sep 12): Diagram Alignment & Project Gantt Chart
- Reviewed and corrected all diagrams to follow the exact notation conventions required by the course.
- Built the project Gantt chart and mapping every proposal deliverable across a phased development timeline.
- Consolidated the proposal, diagrams, and schedule into the project's documentation package.

## Week 7 (Sep 14 - Sep 20): Mid-Semester Prototype, Report & Evaluation
- Worked on the click-through prototype of the client layer covering the owner's Search & Guide view, Shop Directory, and My Repairs tracking, and the staff's Shop Console and Impact Dashboard.
- Contributed to the Mid-Semester Evaluation Report: introduction and objectives, the three-tier system architecture, and the technical stack.
- Took part in the mid-semester evaluation of the RepairFlow prototype and report with the team.

## Week 8 & Week 9 (Sep 21 - Oct 4): Post-Evaluation Review & Next Steps
- Reviewed the feedback from the mid-semester evaluation with the team and noted the next steps.
- Noted the pending work: the Application and Data layers were designed but not yet implemented.
- Reviewed the planned backend and persistence design (REST API, relational database, vector store for the RAG pipeline) and the CI/CD plan with the team.

## Week 10 (Oct 5 - Oct 11): UML Study & Diagram Preparation
- Studied the course slides on UML class, sequence, collaboration, and deployment diagrams, and collected the content for each diagram from the proposal and the prototype report.

## Week 11 & Week 12 (Oct 12 - Oct 26): UML Class Diagram & Sequence Diagram
- Designed the UML class diagram using the six entities from the ER design (User, Shop, Device, RepairRequest, DocumentationGuide, and SustainabilityLog) with typed attributes, named associations, and multiplicities, following the course notation.
- Designed the UML sequence diagram for the end-to-end repair workflow between the device owner, the RepairFlow platform, the RAG assistant, the external LLM API, the database, and repair shop staff, with numbered messages, activation bars, and dashed returns.
- Redrew the activity diagram as a proper swimlane diagram with yes/no guards, and redrew the use case, ER, and data-flow diagrams (Levels 0, 1, and 2) so that all elements sit inside their boundaries and follow the course notation.

## Week 13 & Week 14 (Oct 26 - Nov 1): Collaboration Diagram & Deployment Diagram
- Designed the UML collaboration diagram showing the same 21 interactions as numbered messages between the objects, with stimuli and returns drawn as per the course slides.
- Designed the UML deployment diagram showing the client device (web browser and frontend), the application server (backend API and RAG assistant), the database server (database and vector store), and the external LLM API, connected through the Internet.

## Week 15 & Week 16 (Nov 2 - Nov 18): Frontend Development
- Worked on the frontend pages of the portal using HTML, CSS, and JavaScript, based on the click-through prototype.
- Made the main pages: Search & Guide, Shop Directory, My Repairs, the shop staff's Shop Console, and the Impact Dashboard, with a simple login window.
- Checked the pages in the browser and fixed the layout and button problems.

## Week 17 & Week 18 (Nov 19 - Nov 29): Final Testing, Delivery & Project Finalisation
- Did the final testing of the whole RepairFlow portal with the team using 15 test cases and noted the result of each.
- Updated the Gantt chart and finished the final project report and presentation.
- Finalised the project and prepared everything for the final delivery.

## References
- UCS503 Software Engineering, CSED, Thapar Institute: Data Flow Diagrams (course slides).
- UCS503 Software Engineering: UML Diagrams I (use case and activity diagrams).
- UCS503 Software Engineering: UML Diagrams II (class diagram).
- UCS503 Software Engineering: UML Diagrams III (interaction, collaboration, and deployment diagrams).
