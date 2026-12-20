export default function Hero() {
  return (
    <section className="hero" id="top">
      <div className="badge">AI-POWERED LEGAL INTELLIGENCE</div>
      <h1>
        Understand Your Documents.
        <br />
        <span>Identify Legal Risks.</span>
      </h1>
      <p>
        Upload a legal document and let LexGuard AI identify important clauses,
        potential risks, and the reasons behind every finding.
      </p>
      <div className="hero-actions">
        <a className="button primary" href="#analyze">
          Analyze a document
        </a>
        <a className="button ghost" href="#how-it-works">
          See how it works
        </a>
      </div>
      <ul className="hero-points">
        <li>PDF, DOCX or pasted text</li>
        <li>Results in seconds</li>
        <li>Documents are not stored</li>
      </ul>
    </section>
  );
}
