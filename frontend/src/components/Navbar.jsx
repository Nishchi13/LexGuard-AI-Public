import { ShieldIcon } from "./Icons";

export default function Navbar() {
  return (
    <header className="navbar">
      <a className="logo" href="#top" aria-label="LexGuard AI home">
        <span className="logo-icon">
          <ShieldIcon width={20} height={20} />
        </span>
        <span>
          LexGuard <strong>AI</strong>
        </span>
      </a>
      <nav className="nav-links" aria-label="Main">
        <a href="#how-it-works">How it works</a>
        <a href="#what-we-check">What we check</a>
        <a href="#faq">FAQ</a>
        <a className="nav-cta" href="#analyze">
          Analyze a document
        </a>
      </nav>
    </header>
  );
}
