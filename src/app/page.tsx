import { Suspense } from "react";

import { ChatShell } from "@/components/chat-shell";

function ChatShellFallback() {
  return (
    <section className="shell-grid">
      <article className="shell-card">
        <p className="eyebrow">Loading</p>
        <h2>Restoring the pending action timeline.</h2>
        <p>
          Sentinel is hydrating the auth state so the same thread can continue
          after redirect.
        </p>
      </article>
      <aside className="timeline-card">
        <p className="eyebrow">Audit Trail</p>
        <h2>Preparing visible proof.</h2>
        <div className="empty-state">
          <p>The pending action and callback state will appear here.</p>
        </div>
      </aside>
    </section>
  );
}

export default function HomePage() {
  return (
    <main className="page-shell">
      <section className="hero-panel">
        <div className="hero-layout">
          <div>
            <p className="eyebrow">Sentinel</p>
            <h1>Step-up auth and token blindness, made visible.</h1>
            <p className="hero-copy">
              This starter turns a dangerous remediation into a staged security workflow:
              human approval, Auth0 Token Vault interruption, and a blind proxy that
              executes without handing credentials to the model.
            </p>
          </div>
          <div className="hero-proof-strip">
            <section className="hero-proof-card">
              <span className="hero-proof-label">1. Human gate</span>
              <p>Dangerous writes stay blocked until the operator returns from step-up auth.</p>
            </section>
            <section className="hero-proof-card">
              <span className="hero-proof-label">2. Vault interrupt</span>
              <p>Auth0 can stop the workflow and demand a fresh connected account before egress.</p>
            </section>
            <section className="hero-proof-card">
              <span className="hero-proof-label">3. Blind proxy</span>
              <p>The model sees intent and results, while the edge injects provider tokens at runtime.</p>
            </section>
          </div>
        </div>
      </section>
      <Suspense fallback={<ChatShellFallback />}>
        <ChatShell />
      </Suspense>
    </main>
  );
}
