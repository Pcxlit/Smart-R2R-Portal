import { PageHead } from "../components/ui.jsx";

// Team and supervisor details are from the project proposal.
const TEAM = [
  { name: "Punya Chhabra", roll: "1024030684" },
  { name: "Arnav Gupta", roll: "1024030780" },
  { name: "Kaushik Jindal", roll: "1024030431" },
];

const REPO = "https://github.com/Pcxlit/Smart-R2R-Portal/blob/main";

const DOCS = [
  ["Project proposal", `${REPO}/project_proposal/Repair_Flow.pdf`],
  ["Presentation", `${REPO}/docs/SmartR2R_GuideAndReparabilityPortal.pptx`],
  ["Use case diagram", `${REPO}/docs/RepairFlow_UseCase_Diagram.pdf`],
  ["Class diagram", `${REPO}/docs/RepairFlow_Class_Diagram.pdf`],
  ["ER diagram", `${REPO}/docs/RepairFlow_ER_Diagram.pdf`],
  ["Sequence diagram", `${REPO}/docs/RepairFlow_Sequence_Diagram.pdf`],
  ["DFD (level 0, 1, 2)", `${REPO}/docs/RepairFlow_DFD_Diagrams_lvl_0,1,2.pdf`],
  ["Deployment diagram", `${REPO}/docs/RepairFlow_Deployment_Diagram.pdf`],
];

const STACK = [
  ["Frontend", "React 18, React Router, Vite"],
  ["Backend", "Python, FastAPI, SQLAlchemy"],
  ["Database", "SQLite (development), PostgreSQL (deployment)"],
  ["RAG module", "ChromaDB, sentence-transformers (all-MiniLM-L6-v2), Gemini API"],
  ["Data", "Laptop repair guides from iFixit"],
  ["DevOps", "GitHub Actions (ruff, pytest, build), Docker Compose"],
];

export default function About() {
  return (
    <div className="wrap page">
      <PageHead title="About the Project">
        RepairFlow (Smart R2R Portal) is our semester project for UCS503P at Thapar Institute of Engineering and Technology.
      </PageHead>

      <div className="split">
        <div className="stack-lg">
          <section className="card">
            <h2 className="h3" style={{ marginBottom: 10 }}>Problem</h2>
            <p className="muted small" style={{ lineHeight: 1.75 }}>
              Once a laptop is given for repair, the owner usually has no way to track its status or cost. Repair shops
              find it hard to get genuine parts and manuals, and most people don't have clear instructions to try a repair
              themselves. Because of this, people often replace devices instead of repairing them, which adds to e-waste
              (62 million tonnes worldwide in 2022, with only 22% properly recycled).
            </p>
          </section>

          <section className="card">
            <h2 className="h3" style={{ marginBottom: 10 }}>What we built</h2>
            <ul className="muted small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>
              <li>A repair assistant that uses RAG over iFixit laptop repair guides and shows the sources it used</li>
              <li>A directory of verified repair shops with upfront prices, ratings and distance</li>
              <li>Repair requests with a tracking ID and status updates from the shop</li>
              <li>A parts and documentation hub</li>
              <li>Reparability scores for each laptop model</li>
              <li>A sustainability dashboard showing repairs done and e-waste saved</li>
              <li>An admin panel for shop verification and the evaluation metrics from our proposal</li>
            </ul>
          </section>

          <section>
            <h2 className="h3" style={{ marginBottom: 12 }}>Tech stack</h2>
            <div className="table-wrap">
              <table className="table">
                <tbody>
                  {STACK.map(([k, v]) => (
                    <tr key={k}><td style={{ width: 160 }}><strong>{k}</strong></td><td>{v}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="stack">
          <section className="card">
            <h2 className="h3" style={{ marginBottom: 14 }}>Team</h2>
            <div className="stack-sm">
              {TEAM.map((m) => (
                <div key={m.roll} className="row" style={{ gap: 12, flexWrap: "nowrap" }}>
                  <span className="source-idx" style={{ width: 34, height: 34, fontSize: "0.8rem" }}>
                    {m.name.split(" ").map((w) => w[0]).join("")}
                  </span>
                  <div>
                    <div className="small" style={{ fontWeight: 600 }}>{m.name}</div>
                    <div className="xs faint">{m.roll}</div>
                  </div>
                </div>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>Submitted to: Dr. Jelani Asif</p>
          </section>

          <section className="card">
            <h2 className="h3" style={{ marginBottom: 10 }}>Documents</h2>
            <div className="stack-sm">
              {DOCS.map(([label, href]) => (
                <a key={label} className="small lime" href={href} target="_blank" rel="noreferrer">{label}</a>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
