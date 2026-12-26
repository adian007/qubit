import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Search,
  Workflow,
  PanelsTopLeft,
  Folder,
  History,
  RefreshCw,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import { descriptions, names, presets } from "../public/quantum";
import { Preview, Reference } from "./pages";
import { Tool } from "./ui";

const services = [
  [
    "learn",
    BookOpen,
    "Quantum lab and API",
    "Try interactive experiments, check your answers and download the Python client.",
    "developer",
  ],
  [
    "composer",
    Workflow,
    "Circuit simulator",
    "Build circuits with up to 20 qubits. Step through gates, inspect a state vector or Bloch sphere, and export results as CSV.",
    "editing",
  ],
  [
    "templates",
    PanelsTopLeft,
    "Circuit templates",
    "Open a working example of entanglement, superposition or phase kickback and edit it in the composer.",
    "quickstart",
  ],
  [
    "circuits",
    Folder,
    "Private circuit library",
    "Save up to 500 circuits. Search by name, update an existing design or make a separate copy.",
    "saving",
    true,
  ],
  [
    "history",
    History,
    "Run history",
    "Reopen the original measurement counts from your 100 most recent sampled runs.",
    "results",
    true,
  ],
  [
    "settings",
    UserRound,
    "Account settings",
    "Change your display name or password and manage your sign-in session.",
    "account",
    true,
  ],
];
export function Services({ user }) {
  const [status, setStatus] = useState("Checking"),
    [revision, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let live = true;
    setStatus("Checking");
    fetch("/healthz", { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (!r.ok || !(await r.json()).ok) throw Error();
        if (live) setStatus("Connected");
      })
      .catch(() => {
        if (live) setStatus("Unavailable");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [revision]);
  return (
    <div className="page services">
      <div className="row">
        <h1>Services</h1>
        <div className="right server">
          <span className={status} role="status">
            API · {status}
          </span>
          <Tool
            label="Check connection"
            icon={RefreshCw}
            disabled={status === "Checking"}
            onClick={() => refresh(revision + 1)}
          />
        </div>
      </div>
      <p>Choose a tool to open it or read its guide.</p>
      <div className="service-list">
        {services.map(([id, Icon, name, description, guide, privateItem]) => (
          <div className="service" key={id}>
            <Icon className="service-icon" />
            <div>
              <h2>
                <a href={"#" + id}>
                  {name}
                  <ArrowUpRight />
                </a>
              </h2>
              <p>{description}</p>
            </div>
            <span className="access-level">
              {privateItem && !user ? (
                <>
                  <LockKeyhole />
                  Account required
                </>
              ) : privateItem ? (
                "Private"
              ) : (
                "Guest access"
              )}
            </span>
            <a
              className="textlink"
              href={"#docs/" + guide}
              aria-label={name + " guide"}
            >
              <BookOpen />
              Guide
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}

const topics = [
  {
    id: "developer",
    title: "Code, lab and API",
    intro:
      "Use Code to edit a circuit as OpenQASM in Monaco or download a Qiskit program.",
    sections: [
      [
        "OpenQASM subset",
        "Use one q register and optional matching c register. OpenQASM 3 output and simple 2.0 gate statements are supported. Angles accept decimals and multiples of pi. Measure into matching bit indices. Custom instructions and arbitrary control flow are unsupported.",
      ],
      [
        "Analyze",
        "Select Analyze to see entropy, connected correlations, phase, density, the unitary matrix or a timeline. Density and unitary views support up to five qubits without measurements. Large circuits return a subset of basis states plus sampled outcomes.",
      ],
      [
        "Hardware",
        "Download the IBM Runtime Python runner. It runs locally with Aer by default. Supply your own IBM credentials, backend and explicit submit flag for actual hardware.",
      ],
      [
        "Python SDK",
        "Open Quantum lab for lessons and a Python API client. Create a limited simulation key in Settings.",
      ],
    ],
  },

  {
    id: "quickstart",
    title: "Your first circuit",
    intro:
      "Create a Bell pair and check why two qubits give just two possible outcomes.",
    sections: [
      [
        "Start with two qubits",
        "Open the Bell pair example. To build it yourself, choose New circuit from the circuit title menu and remove the last qubit with the minus button. Each wire starts in |0⟩.",
      ],
      [
        "Apply two gates",
        "Place H on q0 in column 1 to create a superposition. Select CX, click q0 in column 2, then click q1. The first wire controls whether the second flips.",
      ],
      [
        "Check the result",
        "The final state is (|00⟩ + |11⟩) / √2. In Exact mode, 00 and 11 each have probability 50%. The other outcomes have probability zero. Select 1,024 shots and run the circuit. Counts near 512 for each outcome are typical.",
      ],
    ],
  },
  {
    id: "editing",
    title: "Circuit composer",
    intro:
      "Build a circuit with up to 20 qubits and 512 columns. Operations and measurement branches share a compute budget.",
    sections: [
      [
        "Place and remove gates",
        "Drag a gate from the toolbar or select its symbol and click a point on a wire. For CX, CZ and SWAP, choose the second wire after the first. The span between the wires must be clear. Click a gate to remove it.",
      ],
      [
        "Inspect an intermediate step",
        "Columns run from left to right. Gates in the same column act on separate wires. Use the step arrows or select an occupied column number to see the state after that column. Play advances automatically. The depth displayed is the final occupied column, including gaps.",
      ],
      [
        "Change the register",
        "Zoom with the magnifiers. Hold Shift and drag to pan. Drag existing gates to move them. Add qubit appends a wire in |0⟩. The minus button removes the last wire and all gates that touch it. Undo restores the previous layout. The expand icon opens focus mode.",
      ],
    ],
  },
  {
    id: "gates",
    title: "Gate reference",
    intro: Object.entries(names)
      .map(([k, v], i) => k + " " + v + " " + descriptions[i])
      .join(" "),
    sections: [],
  },
  {
    id: "results",
    title: "Measurements and CSV",
    intro:
      "Compare exact probabilities with sampled measurements in the computational basis.",
    sections: [
      [
        "Read the bit strings",
        "The leftmost bit represents q0. In |101⟩, the first and last qubits measure 1. The probability of an outcome is the squared magnitude of its complex amplitude.",
      ],
      [
        "Choose the shot count",
        "Run circuit always samples the full circuit. Choose 128, 1,024, 4,096 or 8,192 shots. Each shot is an independent draw. Choose Noise for independent readout flips or global depolarization. These affect shot counts only.",
      ],
      [
        "Compare and export",
        "Use the menu above the chart to switch between Exact and the sampled distribution. The download icon exports a CSV with basis, real and imaginary amplitude components, probability and count. Counts are blank when no sample is available at the current step.",
      ],
    ],
  },
  {
    id: "states",
    title: "Bloch sphere and state vector",
    intro:
      "Explore a single qubit or the full quantum state before measurement.",
    sections: [
      [
        "Inspect a qubit",
        "Choose q0, q1 or another wire from the Bloch sphere menu. Drag to rotate the view. Double-click to reset it. The X, Y and Z coordinates are the expectation values of the Pauli operators.",
      ],
      [
        "Understand purity",
        "A point on the surface is a pure qubit with purity 1. A point at the center has purity 0.5. In a Bell pair, each individual qubit is maximally mixed even though the combined state is pure.",
      ],
      [
        "See relative phase",
        "The State vector tab lists the complex amplitude of each basis state. Try the Quarter turn template and compare steps 1 and 2. S rotates the qubit from the X axis to Y without changing its measurement probabilities.",
      ],
    ],
  },
  {
    id: "saving",
    title: "Saving and run history",
    intro:
      "Sign in to keep circuits and sampled measurements in your private workspace.",
    sections: [
      [
        "Save a design",
        "Choose Save, enter a name and folder, and confirm. Use Share to invite registered editors or create a revocable link. Use the version button to restore earlier snapshots. Edits autosave after the first manual save. Save again to update a project or select Save a new copy to branch it. My circuits holds up to 500 projects. Save before refreshing or signing out.",
      ],
      [
        "Replay a run",
        "Run history keeps your latest 100 signed-in sampled runs, including their original counts. Opening a run creates a draft separate from your saved project. Running it again generates a new sample.",
      ],
      [
        "Resolve a save conflict",
        "When another tab updates the same circuit, save your changes as a new copy or reopen the current version in My circuits. Deleting a project does not remove its separate run snapshots.",
      ],
    ],
  },
  {
    id: "account",
    title: "Account and access",
    intro:
      "Use the composer as a guest or create an account to keep work across sessions.",
    sections: [
      [
        "Create an account",
        "Choose a username with 3–32 letters, numbers, underscores or hyphens. Usernames are case insensitive. Passwords must contain 10–128 characters. Store your password safely because recovery requires configured email delivery.",
      ],
      [
        "Update your account",
        "Select your profile in the header and open Settings. The display name can change without changing the username used to sign in. Changing your password signs out other sessions.",
      ],
      [
        "Sign out",
        "Choose Sign out in the profile menu. Sessions expire after seven days. On a shared device, save your draft and sign out when finished.",
      ],
    ],
  },
  {
    id: "shortcuts",
    title: "Keyboard shortcuts",
    intro: "On macOS, use ⌘ in place of Ctrl.",
    sections: [
      ["Ctrl + S", "Save the current circuit."],
      ["Ctrl + Enter", "Run the complete circuit."],
      ["Ctrl + Z / Ctrl + Shift + Z", "Undo or redo a change."],
      ["← / →", "Move one step backward or forward in the composer."],
      ["H, X, Y, Z, S, T", "Select a single-qubit gate."],
      ["Escape", "Cancel gate placement or close focus mode."],
    ],
  },
];
const articles = [...topics.slice(1), topics[0]];
const url = (article) => "#docs/" + article.id;
export function Docs({ topic, open }) {
  const [query, search] = useState("");
  const id = topic === "#reference" ? "gates" : topic.split("/")[1];
  const current = articles.find((a) => a.id === id) || articles[0];
  const i = articles.indexOf(current);
  const matches = articles.filter((a) =>
    [a.title, a.intro, ...a.sections.flat()]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const example =
    i === 0 ? presets[1] : current.id === "states" ? presets[4] : null;
  useEffect(() => {
    search("");
  }, [topic]);
  return (
    <div className="docs-page">
      <aside>
        <strong>
          <BookOpen />
          Documentation
        </strong>
        <div className="search">
          <Search />
          <input
            aria-label="Search docs"
            type="search"
            placeholder="Search docs"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <div className="contents">
          {matches.map((a) => (
            <a
              href={url(a)}
              key={a.id}
              onClick={() => search("")}
              aria-current={current === a ? "page" : undefined}
            >
              {a.title}
            </a>
          ))}
          {!matches.length && <p>No matching topics.</p>}
        </div>
      </aside>
      <article key={current.id}>
        <div className="crumb">
          Docs <span>/</span> {current.title}
        </div>
        {current.id === "gates" ? (
          <Reference />
        ) : (
          <>
            <h1>{current.title}</h1>
            <p className="intro">{current.intro}</p>
            {example && (
              <section className="example">
                <Preview {...example} />
                <div className="row">
                  <strong>{example.name}</strong>
                  <button
                    className="primary right"
                    onClick={() => open(example)}
                  >
                    Open in composer <ArrowUpRight />
                  </button>
                </div>
              </section>
            )}
            {current.sections.map(([title, text], j) => (
              <div key={title}>
                <h2>
                  {i === 0 ? j + 1 + ". " : ""}
                  {title}
                </h2>
                <p>{text}</p>
              </div>
            ))}
          </>
        )}
        {current.id === "developer" ? (
          <a className="textlink" href="#learn">
            Open Quantum lab and API
          </a>
        ) : current.id === "account" ? (
          <a className="textlink" href="#settings">
            Account settings <ArrowUpRight />
          </a>
        ) : (
          !example && (
            <a
              className="textlink"
              href={current.id === "saving" ? "#circuits" : "#composer"}
            >
              {current.id === "saving" ? "My circuits" : "Go to composer"}{" "}
              <ArrowUpRight />
            </a>
          )
        )}
        <div className="pagination">
          {i > 0 && (
            <a href={url(articles[i - 1])}>
              <ArrowLeft />
              {articles[i - 1].title}
            </a>
          )}
          {i + 1 < articles.length && (
            <a className="right" href={url(articles[i + 1])}>
              {articles[i + 1].title}
              <ArrowRight />
            </a>
          )}
        </div>
      </article>
    </div>
  );
}
