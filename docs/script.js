document.addEventListener("DOMContentLoaded", function () {

  /* ---------- Mobile menu toggle ---------- */
  const menuToggle = document.getElementById("menuToggle");
  const topnav = document.getElementById("topnav");
  if (menuToggle && topnav) {
    menuToggle.addEventListener("click", () => {
      const open = topnav.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    topnav.querySelectorAll(".topnav-link").forEach((link) => {
      link.addEventListener("click", () => {
        topnav.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- Fade-in on scroll ---------- */
  const fadeEls = document.querySelectorAll(".fade-in");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    fadeEls.forEach((el) => observer.observe(el));
  } else {
    fadeEls.forEach((el) => el.classList.add("visible"));
  }

  /* ---------- Assistant demo (saved example outputs) ----------
     The hinge, battery and fan examples are written from the guides in
     code/data/raw; the diagram examples are taken from the diagram PDFs
     in docs/. Replace the answer, snippets and latency values with real
     outputs from your pipeline if you want them exact. */
  const RAG_DEMO = [
    {
      keys: ["hinge", "creak", "loose", "wobbl"],
      query: "hinge is loose and creaking",
      latency: 187,
      answer: "A loose or cracking hinge is usually caused by stripped screws or a cracked plastic mounting point. If the screws are stripped, replace them with slightly wider ones of the same thread pitch. If the plastic mount is cracked, a chassis-specific hinge replacement kit is needed instead of a screw fix.",
      sources: [
        { title: "Laptop Hinge Repair Guide (Generic 13-15 inch models)", section: "Step 4: Find the hinge assembly", snippet: "Loose hinges are usually caused by stripped screws or a cracked plastic mounting point." },
        { title: "Laptop Hinge Repair Guide (Generic 13-15 inch models)", section: "Step 5: Screw fix or replacement", snippet: "If the plastic mount is cracked, a hinge replacement kit is required rather than a screw fix." }
      ]
    },
    {
      keys: ["battery", "swell", "drain", "charge"],
      query: "battery drains fast / feels swollen",
      latency: 152,
      answer: "Treat a swollen battery as a fire risk: do not puncture, bend or press on it, and work in a ventilated area. Power the laptop off fully and disconnect the battery connector from the motherboard before touching the cells. If a swollen cell will not release, stop and ask a professional.",
      sources: [
        { title: "Laptop Battery Replacement Guide (Sealed, non-removable battery models)", section: "Safety warning", snippet: "A swollen lithium battery is a fire risk. Do not puncture, bend, or apply pressure to a swollen cell." },
        { title: "Laptop Battery Replacement Guide (Sealed, non-removable battery models)", section: "Step 3: Disconnect first", snippet: "Disconnect the battery connector from the motherboard first, before attempting to remove the battery cells." }
      ]
    },
    {
      keys: ["fan", "overheat", "loud", "noisy", "thermal"],
      query: "fan is loud and the laptop gets very hot",
      latency: 171,
      answer: "A loud fan on a laptop that runs hot usually points to the fan itself, so the guides walk through replacing it. They start with unplugging and powering the laptop off, then lifting the keyboard and removing the bottom plate screws to reach the fan. The ASUS X42J guide is rated Moderate and needs a Phillips #0 screwdriver, a metal spudger and nylon-tipped tweezers.",
      sources: [
        { title: "ASUS X42J Laptop Fan Replacement", section: "Difficulty and tools", snippet: "Difficulty: Moderate. Tools needed: Phillips #0 Screwdriver, Metal Spudger, Nylon Tipped Tweezers." },
        { title: "ASUS X42J Laptop Fan Replacement", section: "Step 1: Before you start", snippet: "Make sure your device is unplugged and turned off before proceeding." }
      ]
    },
    {
      keys: ["class", "model", "object"],
      query: "class diagram / object model",
      latency: 142,
      answer: "The class diagram has six classes: User, Shop, Device, RepairRequest, DocumentationGuide and SustainabilityLog. A user submits repair requests, a shop receives them, each request involves a device, and a device is documented by guides. Every completed request generates a sustainability log entry.",
      sources: [
        { title: "Class Diagram", section: "Domain classes", snippet: "Defines User, Shop, Device, RepairRequest, DocumentationGuide and SustainabilityLog with their attributes and operations." },
        { title: "Class Diagram", section: "Relationships", snippet: "Links the classes with named associations: submits, receives, involves, documented by and generates." }
      ]
    },
    {
      keys: ["deployment", "server", "host", "infrastructure"],
      query: "deployment architecture",
      latency: 165,
      answer: "The deployment diagram shows a client device running the web front end in a browser, an application server hosting the backend API and the RAG assistant, and a database server holding the database and the vector store. The application server also calls an external LLM API over the internet.",
      sources: [
        { title: "Deployment Diagram", section: "System topology", snippet: "Shows the client device, application server, database server and external LLM API as separate nodes." },
        { title: "Deployment Diagram", section: "Components per node", snippet: "Places the backend API and RAG assistant on the application server and the database and vector store on the database server." }
      ]
    },
    {
      keys: ["sequence", "flow", "interaction", "step"],
      query: "sequence diagram interaction",
      latency: 174,
      answer: "The sequence diagram has 21 messages between the device owner, RepairFlow, the RAG assistant, the external LLM API, the database and shop staff. The owner describes a fault, guides are retrieved and an answer is generated, verified shops are ranked, and a request is submitted and tracked until closing the repair logs the e-waste diverted.",
      sources: [
        { title: "Sequence Diagram", section: "Guidance flow (messages 1-10)", snippet: "From describing the device or fault to receiving guides, a reparability score and ranked shops." },
        { title: "Sequence Diagram", section: "Request flow (messages 11-21)", snippet: "From submitting a request and getting a tracking ID to confirming, updating status and cost, and closing the repair." }
      ]
    },
    {
      keys: ["collaboration", "actor", "component"],
      query: "collaboration diagram",
      latency: 159,
      answer: "The collaboration diagram shows the same 21 interactions as numbered messages between the device owner, RepairFlow, the RAG assistant, the external LLM API, the database and shop staff.",
      sources: [
        { title: "Collaboration Diagram", section: "Numbered messages", snippet: "Each interaction from the sequence diagram appears as a numbered message between two objects." },
        { title: "Collaboration Diagram", section: "Objects", snippet: "Connects the device owner and shop staff to the RepairFlow platform, the RAG assistant, the LLM API and the database." }
      ]
    }
  ];

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function matchDemo(text) {
    const q = text.toLowerCase();
    return RAG_DEMO.find((d) => d.keys.some((k) => q.includes(k)));
  }

  function renderDemo(inputText) {
    const out = document.getElementById("demoOutput");
    const data = matchDemo(inputText);

    if (!data) {
      out.innerHTML = `<p class="demo-empty">No indexed guide matches that yet — try searching for "hinge", "battery", "fan", "class diagram", "deployment", "sequence", or "collaboration".</p>`;
      return;
    }

    let html = `<p class="demo-meta">Query: "${escapeHtml(inputText)}" &middot; retrieved in ${data.latency}ms</p>`;

    html += `
      <div class="demo-source">
        <h4>Generated answer</h4>
        <span class="section-label">Written from the sources below</span>
        <p>${data.answer}</p>
      </div>`;

    data.sources.forEach((s) => {
      html += `
        <div class="demo-source">
          <h4>${s.title}</h4>
          <span class="section-label">${s.section}</span>
          <p>${s.snippet}</p>
        </div>`;
    });

    out.innerHTML = html;
  }

  const demoForm = document.getElementById("demoForm");
  const demoInput = document.getElementById("demoInput");
  if (demoForm && demoInput) {
    demoForm.addEventListener("submit", (e) => {
      e.preventDefault();
      renderDemo(demoInput.value.trim() || "hinge is loose");
    });
  }

  document.querySelectorAll(".demo-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const text = chip.dataset.demo;
      if (demoInput) demoInput.value = text;
      renderDemo(text);
    });
  });

  // show the first example on load
  renderDemo("hinge is loose and creaking");
});
