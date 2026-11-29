import { useState } from "react";
import { PageHead, RepairProgress, ScoreGauge, StarInput, Stars, StatusBadge } from "../components/ui.jsx";

const COLORS = [
  ["--black", "#0A0C09", "Page background"],
  ["--black-soft", "#0F110C", "Alternate sections"],
  ["--panel", "#14170F", "Cards"],
  ["--panel-raised", "#191C13", "Nested surfaces"],
  ["--lime", "#C6F135", "Accent, primary action"],
  ["--lime-dim", "#8FA83A", "Hover borders"],
  ["--lime-deep", "#5C7024", "Quiet accents"],
  ["--paper", "#EDEFE4", "Primary text"],
  ["--ink-soft", "#9BA391", "Secondary text"],
  ["--ink-faint", "#6E7566", "Meta, captions"],
  ["--amber", "#E3A73E", "Warning, stale"],
  ["--danger", "#E0634A", "Destructive, errors"],
];

const TYPE = [
  ["Poppins 700", <span key="h" style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: "2.2rem", lineHeight: 1.1 }}>Right to repair</span>],
  ["Poppins 600", <span key="h2" style={{ fontFamily: "var(--font-head)", fontWeight: 600, fontSize: "1.4rem" }}>Section heading</span>],
  ["Inter 400", <span key="b" style={{ fontSize: "0.95rem" }}>Normal text uses Inter at 15-16px.</span>],
  ["JetBrains Mono", <span key="m" className="tracking-id" style={{ fontSize: "1rem" }}>RF-7K2M9Q</span>],
];

function Block({ n, title, text, children }) {
  return (
    <section className="ds-block">
      <header>
        <span className="eyebrow">{n}</span>
        <h2>{title}</h2>
        <p>{text}</p>
      </header>
      <div>{children}</div>
    </section>
  );
}

export default function DesignSystem() {
  const [stars, setStars] = useState(4);
  const [chip, setChip] = useState("battery");
  return (
    <div className="wrap page">
      <PageHead title="Style Guide">
        Colours, fonts and components used in the app. Defined in <code>src/styles/tokens.css</code> and <code>components.css</code>.
      </PageHead>

      <Block n="colours" title="Colours" text="Dark background with lime as the main accent colour. Amber is used for warnings and red for errors.">
        <div className="swatches">
          {COLORS.map(([token, hex, use]) => (
            <div className="swatch" key={token}>
              <i style={{ background: `var(${token})` }} />
              <div><strong>{use}</strong><code>{token} | {hex}</code></div>
            </div>
          ))}
        </div>
      </Block>

      <Block n="type" title="Typography" text="Poppins for headings, Inter for normal text and JetBrains Mono only for tracking IDs.">
        {TYPE.map(([name, sample]) => (
          <div className="type-row" key={name}><code>{name}</code>{sample}</div>
        ))}
      </Block>

      <Block n="cards" title="Cards" text="Cards and inputs use an 8px border radius. Important cards get a lime border.">
        <div className="row">
          <div className="card card-cut card-accent" style={{ width: 220 }}><span className="small faint">Highlighted card</span></div>
          <div className="card" style={{ width: 220 }}><span className="small faint">Normal card</span></div>
        </div>
      </Block>

      <Block n="buttons" title="Buttons & chips" text="Lime button for the main action, outline buttons for other actions and red for cancel/delete.">
        <div className="stack">
          <div className="row">
            <button className="btn btn-primary">Primary</button>
            <button className="btn btn-outline">Outline</button>
            <button className="btn btn-ghost">Ghost</button>
            <button className="btn btn-danger">Cancel request</button>
            <button className="btn btn-primary" disabled>Disabled</button>
          </div>
          <div className="chip-row">
            {["battery", "screen", "hinge", "keyboard"].map((c) => (
              <button key={c} className={`chip ${chip === c ? "active" : ""}`} onClick={() => setChip(c)}>{c}</button>
            ))}
          </div>
        </div>
      </Block>

      <Block n="status" title="Status badges" text="Each repair status has its own colour. The dots show whether a service is online.">
        <div className="stack">
          <div className="row">
            {["submitted", "diagnosing", "awaiting_parts", "ready_for_pickup", "completed", "cancelled", "rejected"].map((s) => <StatusBadge key={s} status={s} />)}
            <span className="badge badge-amber">stale | 56h</span>
          </div>
          <div className="row">
            <span className="status-strip-row"><i className="pulse pulse-live" />online</span>
            <span className="status-strip-row"><i className="pulse pulse-amber" />degraded</span>
            <span className="status-strip-row"><i className="pulse pulse-off" />offline</span>
          </div>
          <RepairProgress status="in_repair" history={[]} />
        </div>
      </Block>

      <Block n="forms" title="Forms" text="Inputs, dropdowns, the assistant search box and error messages.">
        <div className="stack">
          <form className="prompt" onSubmit={(e) => e.preventDefault()}>
            <span className="prompt-sigil">&gt;</span>
            <input placeholder="hinge is loose and creaking" aria-label="Example prompt" />
            <button className="btn btn-primary btn-sm">Ask</button>
          </form>
          <div className="grid-2">
            <label className="field"><span className="field-label">laptop model</span><input className="input" placeholder="Dell XPS 13 9370" /></label>
            <label className="field"><span className="field-label">sort</span><select className="select"><option>Best rated</option></select></label>
          </div>
          <div className="form-error">Can't move from submitted to completed.</div>
        </div>
      </Block>

      <Block n="data" title="Data display" text="Stat cards, the score gauge, rating stars and list rows.">
        <div className="stack">
          <div className="tiles">
            <div className="tile tile-lime"><div className="tile-value">42</div><div className="tile-label">repairs completed</div></div>
            <div className="tile"><div className="tile-value">84<small>kg</small></div><div className="tile-label">e-waste avoided</div></div>
          </div>
          <div className="row" style={{ gap: 24 }}>
            <ScoreGauge score={7.6} />
            <ScoreGauge score={4.2} small />
            <div className="stack-sm">
              <Stars value={4.5} count={12} />
              <StarInput value={stars} onChange={setStars} />
            </div>
          </div>
          <div className="log">
            <div className="log-line"><span className="log-code done">[done]</span><span className="log-msg"><strong>RAG module</strong> retrieves and answers from guides.</span></div>
            <div className="log-line"><span className="log-code warn">[stale]</span><span className="log-msg">No update from the shop for 56 hours.</span></div>
          </div>
        </div>
      </Block>

      <Block n="loading" title="Loading states" text="Spinner and placeholder shown while data loads. Animations are turned off if the system has reduced motion enabled.">
        <div className="row">
          <div className="skeleton" style={{ width: 200, height: 18 }} />
          <span className="spinner" />
        </div>
      </Block>
    </div>
  );
}
