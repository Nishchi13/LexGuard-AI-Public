import { useEffect, useState } from "react";
import Analyzer from "./components/Analyzer";
import Hero from "./components/Hero";
import { Faq, Footer, HowItWorks, WhatWeCheck } from "./components/InfoSections";
import Navbar from "./components/Navbar";
import Results from "./components/Results";
import "./App.css";

function App() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  // Bring the report into view when a new analysis arrives.
  useEffect(() => {
    if (result) {
      document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  const reset = () => {
    setResult(null);
    document.getElementById("analyze")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="app">
      <Navbar />
      <main className="container">
        <Hero />
        <Analyzer onResult={setResult} loading={loading} setLoading={setLoading} />
        {result && <Results result={result} onReset={reset} />}
        <HowItWorks />
        <WhatWeCheck />
        <Faq />
      </main>
      <Footer />
    </div>
  );
}

export default App;
