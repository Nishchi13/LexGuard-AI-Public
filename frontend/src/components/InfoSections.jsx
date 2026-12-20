import { FileIcon, SearchIcon, ShieldIcon } from "./Icons";

const STEPS = [
  {
    icon: FileIcon,
    title: "Upload your document",
    text: "Drop in a PDF or DOCX contract, or paste the text. LexGuard AI extracts the wording, including text inside tables.",
  },
  {
    icon: SearchIcon,
    title: "Clauses are checked",
    text: "Each sentence is sorted into a clause type and checked against phrases that often signal one-sided or risky terms.",
  },
  {
    icon: ShieldIcon,
    title: "Review the findings",
    text: "You get an overall risk score, each flagged clause with the phrase that triggered it, and a recommendation for what to do next.",
  },
];

const CATEGORIES = [
  ["Termination", "Notice periods, breach, and who can end the agreement and how."],
  ["Payment", "Fees, invoices, compensation and amounts payable."],
  ["Confidentiality", "Non-disclosure duties and how confidential information is handled."],
  ["Liability", "Damages, losses, indemnities and who carries the risk."],
];

const FAQ = [
  [
    "Is my document stored?",
    "No. The document is read in memory to extract its text, analyzed, and then discarded. Nothing is saved on the server.",
  ],
  [
    "Is this legal advice?",
    "No. LexGuard AI is an automated screening tool that points you to clauses worth a closer look. For decisions that matter, ask a qualified lawyer.",
  ],
  [
    "How is the risk score calculated?",
    "Each flagged clause adds points: 30 for a high-risk phrase and 15 for a medium-risk phrase, up to a maximum of 100. A score of 60 or more is High, 25 or more is Medium, and anything lower is Low.",
  ],
  [
    "Which files can I upload?",
    "Text-based PDF and DOCX files up to 10 MB. Scanned PDFs without a text layer cannot be read yet; paste the text instead.",
  ],
];

export function HowItWorks() {
  return (
    <section className="info-section" id="how-it-works">
      <div className="section-label">HOW IT WORKS</div>
      <h2>From document to risk report in three steps</h2>
      <div className="steps">
        {STEPS.map(({ icon: Icon, title, text }, index) => (
          <div className="step" key={title}>
            <div className="step-icon">
              <Icon />
            </div>
            <span className="step-number">Step {index + 1}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function WhatWeCheck() {
  return (
    <section className="info-section" id="what-we-check">
      <div className="section-label">WHAT WE CHECK</div>
      <h2>Clause types and risk levels</h2>
      <div className="check-grid">
        {CATEGORIES.map(([name, text]) => (
          <div className="check-card" key={name}>
            <h3>{name}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>
      <div className="levels">
        <div className="level high">
          <span className="risk high">High</span>
          <p>Phrases such as “unlimited liability”, “sole discretion” or “without notice” that can create a serious imbalance.</p>
        </div>
        <div className="level medium">
          <span className="risk medium">Medium</span>
          <p>Penalties, breach, termination and compensation terms that carry real obligations or consequences.</p>
        </div>
        <div className="level low">
          <span className="risk low">Low</span>
          <p>Relevant clauses with no known risk phrase. Still worth reading in the context of the whole agreement.</p>
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section className="info-section" id="faq">
      <div className="section-label">FAQ</div>
      <h2>Questions and answers</h2>
      <div className="faq">
        {FAQ.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div>
        <strong>LexGuard AI</strong> · Intelligent Legal Risk Analysis
      </div>
      <p>
        LexGuard AI provides automated guidance and is not a substitute for advice from a qualified lawyer.
      </p>
      <p>© {new Date().getFullYear()} LexGuard AI</p>
    </footer>
  );
}
