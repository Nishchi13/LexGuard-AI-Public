import { useCallback, useEffect, useState } from "react";
import * as api from "./api";
import AccountModal from "./components/AccountModal";
import Analyzer from "./components/Analyzer";
import ChatWidget from "./components/ChatWidget";
import Compare from "./components/Compare";
import Hero from "./components/Hero";
import History from "./components/History";
import { Cta, Faq, Footer, HowItWorks, WhatWeCheck } from "./components/InfoSections";
import Navbar from "./components/Navbar";
import Results from "./components/Results";
import { scrollToTarget, useSmoothScroll } from "./motion/smoothScroll";
import { useScrollReveal } from "./motion/useMotion";
import "./App.css";
import "./motion/motion.css";
import "./theme/velia.css";

const DEFAULT_CONFIG = { ai_enabled: false, ocr_enabled: false, accounts_enabled: true };

function App() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [user, setUser] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  useScrollReveal();
  useSmoothScroll();

  // Find out which optional features the server has, and who is signed in.
  useEffect(() => {
    api.getConfig().then(setConfig).catch(() => {});
    if (api.getToken()) {
      api
        .getMe()
        .then((data) => setUser(data.user))
        .catch(() => api.setToken(null));
    }
  }, []);

  // Bring the report into view when a new analysis arrives.
  useEffect(() => {
    if (result) {
      scrollToTarget("#results");
    }
  }, [result]);

  const reset = () => {
    setResult(null);
    scrollToTarget("#analyze");
  };

  const signedIn = useCallback((data) => {
    api.setToken(data.token);
    setUser(data.user);
    setAccountOpen(false);
  }, []);

  const signOut = async () => {
    try {
      await api.logout();
    } catch {
      // Signing out locally is enough if the server can't be reached.
    }
    api.setToken(null);
    setUser(null);
    setHistoryOpen(false);
  };

  const openReport = (report) => {
    setHistoryOpen(false);
    setResult(report);
  };

  return (
    <div className="app">
      <Navbar
        user={user}
        accountsEnabled={config.accounts_enabled}
        onSignIn={() => setAccountOpen(true)}
        onSignOut={signOut}
        onHistory={() => setHistoryOpen(true)}
      />
      <main>
        <Hero />
        <div className="wrap narrow work">
          <Analyzer
            onResult={setResult}
            loading={loading}
            setLoading={setLoading}
            config={config}
            user={user}
            onSignIn={() => setAccountOpen(true)}
          />
          {result && (
            <Results
              result={result}
              onReset={reset}
              config={config}
              onAsk={() => setChatOpen(true)}
            />
          )}
        </div>
        <WhatWeCheck />
        <HowItWorks />
        <div className="wrap narrow work">
          <Compare config={config} />
        </div>
        <Faq />
        <Cta />
      </main>
      <Footer />

      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} onSignedIn={signedIn} />}
      {historyOpen && user && (
        <History onClose={() => setHistoryOpen(false)} onOpen={openReport} />
      )}
      {/* A new key starts a fresh conversation for each document. */}
      <ChatWidget
        key={result ? `${result.filename}-${result.text_length}` : "general"}
        open={chatOpen}
        setOpen={setChatOpen}
        aiEnabled={config.ai_enabled}
        document={result}
      />
    </div>
  );
}

export default App;
