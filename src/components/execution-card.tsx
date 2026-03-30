"use client";

import { useEffect, useMemo, useState } from "react";

import type { SentinelGraphState } from "@/graph/state";
import type { PendingAction, TokenVaultInterruption } from "@/server/types";

type ExecutionCardProps = {
  pendingAction: PendingAction;
  graphState: SentinelGraphState;
  isResuming: boolean;
  isExecuting: boolean;
  interruption: TokenVaultInterruption | null;
  onResume: () => void;
  onExecute: () => void;
};

type PlaybackLine = {
  id: string;
  tone: "comment" | "default" | "auth0" | "success";
  body: string;
};

function getExecutionStateLabel(
  graphState: SentinelGraphState,
  executionSummary: PendingAction["executionSummary"],
  interruption: TokenVaultInterruption | null
) {
  if (executionSummary) {
    return "proved";
  }

  if (interruption) {
    return "interrupted";
  }

  if (graphState.executionStatus === "ready_to_execute") {
    return "armed";
  }

  if (graphState.executionStatus === "ready_to_resume") {
    return "sealed";
  }

  return "waiting";
}

function getRollbackStatusLabel(status: string) {
  switch (status) {
    case "prepared":
      return "ready";
    case "not_needed":
      return "not needed";
    default:
      return status;
  }
}

export function ExecutionCard({
  pendingAction,
  graphState,
  isResuming,
  isExecuting,
  interruption,
  onResume,
  onExecute
}: ExecutionCardProps) {
  const needsResume = graphState.executionStatus === "ready_to_resume";
  const canExecute = graphState.executionStatus === "ready_to_execute";
  const executionSummary = pendingAction.executionSummary;
  const hasInterruptScopes = Boolean(interruption?.requiredScopes.length);
  const executionState = getExecutionStateLabel(graphState, executionSummary, interruption);
  const visibleScopes =
    interruption?.requiredScopes.length ? interruption.requiredScopes : pendingAction.requiredScopes;
  const affectedProvidersLabel = pendingAction.affectedProviders.join(" + ");
  const touchedDomains = executionSummary
    ? Array.from(new Set(executionSummary.steps.map((step) => step.destinationDomain))).join(" · ")
    : affectedProvidersLabel;
  const rollbackReadyCount = executionSummary
    ? executionSummary.rollbackLedger.filter((entry) => entry.status === "prepared").length
    : pendingAction.rollbackPlan.length;
  const firstDestination =
    executionSummary?.steps[0]?.destinationDomain ??
    interruption?.connection ??
    pendingAction.affectedProviders[0] ??
    "provider edge";
  const connectedAccountLabel =
    interruption?.connection ?? pendingAction.affectedProviders[0] ?? "github";
  const platformDestinations = executionSummary
    ? executionSummary.steps.map((step) => step.destinationDomain).join(", ")
    : pendingAction.affectedProviders.join(", ");
  const [playbackNonce, setPlaybackNonce] = useState(0);
  const [visibleLineCount, setVisibleLineCount] = useState(0);

  const playbackLines = useMemo<PlaybackLine[]>(() => {
    if (!executionSummary) {
      return [];
    }

    return [
      {
        id: "comment-1",
        tone: "comment",
        body:
          "# The model requests a rotation. No provider credential appears in the tool payload."
      },
      {
        id: "prompt-1",
        tone: "default",
        body: `$ agent.rotate_secret --providers ${affectedProvidersLabel}`
      },
      {
        id: "prompt-2",
        tone: "default",
        body: `> policy.manifest allow-listed ${executionSummary.steps.length} write operations`
      },
      {
        id: "auth0-1",
        tone: "auth0",
        body: `> auth0.token_vault resolving connected account for ${connectedAccountLabel}`
      },
      {
        id: "auth0-2",
        tone: "auth0",
        body: "> edge.proxy injected Authorization: Bearer gho_************************"
      },
      {
        id: "prompt-3",
        tone: "default",
        body: `> destination verified against ${firstDestination}`
      },
      ...executionSummary.steps.map((step) => ({
        id: step.id,
        tone: "success" as const,
        body: `> [${step.status}] ${step.toolId} - ${step.summary}`
      })),
      {
        id: "comment-2",
        tone: "comment",
        body: `# Rotated secret preview: ${executionSummary.generatedSecretPreview}`
      }
    ];
  }, [affectedProvidersLabel, connectedAccountLabel, executionSummary, firstDestination]);

  useEffect(() => {
    if (!playbackLines.length) {
      setVisibleLineCount(0);
      return;
    }

    setVisibleLineCount(0);
    let nextCount = 0;

    const interval = window.setInterval(() => {
      nextCount += 1;
      setVisibleLineCount(nextCount);

      if (nextCount >= playbackLines.length) {
        window.clearInterval(interval);
      }
    }, 240);

    return () => {
      window.clearInterval(interval);
    };
  }, [playbackLines, playbackNonce]);

  return (
    <article className="execution-card execution-card-spotlight">
      <div className="pill-row execution-pill-row">
        <span className="pill pill-auth0">Auth0 Token Vault</span>
        <span className="pill">Execution: {pendingAction.status}</span>
        <span className="pill">State: {executionState}</span>
        <span className="pill">
          Mode: {executionSummary?.mode ?? (canExecute ? "armed" : "sealed")}
        </span>
      </div>
      <div className="execution-hero">
        <div>
          <h3>Secure execution proxy</h3>
          <p>
            The model drafts the remediation plan, but the write path stays blind. Auth0
            Token Vault resolves the user&apos;s connected account token at runtime and the
            proxy injects it server-side just before egress.
          </p>
        </div>
        <div className="security-grid">
          <section className="security-grid-card">
            <span className="security-grid-label">Agent intent</span>
            <strong>Plan only</strong>
            <p>The AI can request a rotation, but it never receives a raw provider token.</p>
          </section>
          <section className="security-grid-card">
            <span className="security-grid-label">Vault exchange</span>
            <strong>Connected account</strong>
            <p>Auth0 decides whether the account is ready or if human re-authorization is required.</p>
          </section>
          <section className="security-grid-card">
            <span className="security-grid-label">Controlled egress</span>
            <strong>Proxy enforced</strong>
            <p>Only allow-listed destinations can receive a signed request from the server edge.</p>
          </section>
        </div>
      </div>
      {interruption ? (
        <section className="token-vault-alert">
          <div className="token-vault-alert-header">
            <span className="alert-kicker">Connection required</span>
            <h4>Auth0 paused the workflow before the dangerous write path opened.</h4>
          </div>
          <p>
            Token Vault needs a fresh authorization for <strong>{interruption.connection}</strong>{" "}
            before the secure workflow can continue. The LLM is blocked until the operator
            reconnects the provider in Auth0.
          </p>
          <div className="pill-row">
            <span className="pill pill-outline">Provider: {interruption.connection}</span>
            <span className="pill pill-outline">Behavior: {interruption.behavior}</span>
            <span className="pill pill-outline">
              {hasInterruptScopes
                ? `Permissions: ${interruption.requiredScopes.join(", ")}`
                : "Permissions come from the GitHub App installation"}
            </span>
          </div>
          <a className="auth0-primary-button" href={interruption.reauthorizationUrl}>
            Connect {interruption.connection} via Auth0
          </a>
        </section>
      ) : null}
      {!executionSummary ? (
        <section className="execution-stage-panel">
          <div className="execution-stage-copy">
            <span className="stage-number">Stage 3</span>
            <h4>Unlock the blind proxy</h4>
            <p>
              Resume the graph after step-up auth, then run the secure workflow so the
              Token Vault exchange and proxy injection become visible.
            </p>
          </div>
          <div className="button-row">
            {needsResume ? (
              <button
                className="primary-button"
                type="button"
                disabled={isResuming}
                onClick={onResume}
              >
                {isResuming ? "Rehydrating graph..." : "1. Rehydrate graph"}
              </button>
            ) : null}
            {canExecute ? (
              <button
                className="auth0-primary-button"
                type="button"
                disabled={isExecuting}
                onClick={onExecute}
              >
                {isExecuting ? "Injecting tokens..." : "2. Execute with Token Vault"}
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
      {executionSummary ? (
        <>
          <div className="perception-grid">
            <section className="perception-card">
              <span className="proof-label">What the AI sees</span>
              <strong>{pendingAction.incidentSummary}</strong>
              <ul className="perception-list">
                <li>Intent, provider names, and the rollback plan.</li>
                <li>Preview of the rotated secret, never the full value.</li>
                <li>No access token, no cookie, no direct GitHub credential.</li>
              </ul>
            </section>
            <section className="perception-card perception-card-platform">
              <span className="proof-label">What the platform sees</span>
              <strong>Connected account + edge policy + injected auth</strong>
              <ul className="perception-list">
                <li>Connected account: {connectedAccountLabel}</li>
                <li>Allowed destinations: {platformDestinations}</li>
                <li>Runtime injection: Bearer token resolved only inside the proxy.</li>
              </ul>
            </section>
          </div>
          <div className="proof-strip">
            <section className="proof-tile">
              <span className="proof-label">Secret preview</span>
              <strong>{executionSummary.generatedSecretPreview}</strong>
              <p>The UI only reveals a preview of the rotated value, never the raw secret.</p>
            </section>
            <section className="proof-tile">
              <span className="proof-label">Destinations touched</span>
              <strong>{touchedDomains}</strong>
              <p>The proxy only spoke to the domains approved by the manifest and workflow.</p>
            </section>
            <section className="proof-tile">
              <span className="proof-label">Rollback readiness</span>
              <strong>{rollbackReadyCount} entries</strong>
              <p>The execution ledger preserved rollback breadcrumbs before and after the write.</p>
            </section>
          </div>
          <section className="mock-terminal">
            <div className="mock-terminal-header">
              <div className="mock-terminal-dots">
                <span className="dot dot-red" />
                <span className="dot dot-yellow" />
                <span className="dot dot-green" />
              </div>
              <span className="mock-terminal-title">Egress proxy log · token blindness active</span>
              <button
                className="terminal-replay-button"
                type="button"
                onClick={() => setPlaybackNonce((value) => value + 1)}
              >
                Replay proof
              </button>
            </div>
            <div className="mock-terminal-body">
              {playbackLines.slice(0, visibleLineCount).map((line) => (
                <p
                  key={`${playbackNonce}-${line.id}`}
                  className={
                    line.tone === "comment"
                      ? "terminal-comment"
                      : line.tone === "auth0"
                        ? "terminal-auth0"
                        : line.tone === "success"
                          ? "terminal-success"
                          : undefined
                  }
                >
                  {line.body}
                </p>
              ))}
            </div>
          </section>
          <div className="execution-details-grid">
            <section className="execution-detail-card">
              <span className="proof-label">Provider permissions</span>
              <strong>{visibleScopes.join(", ")}</strong>
              <p>These are the permissions the workflow needed to finish the remediation.</p>
            </section>
            <section className="execution-detail-card">
              <span className="proof-label">Rollback ledger</span>
              <ul className="rollback-list">
                {executionSummary.rollbackLedger.map((entry) => (
                  <li key={entry.id}>
                    <span>{entry.title}</span>
                    <span>{getRollbackStatusLabel(entry.status)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <p>
            {needsResume
              ? "Start with Stage 2 above. Once the thread is rehydrated, this panel becomes the visible proof that the blind proxy is armed."
              : "Resume the graph first, then execute the secure provider workflow."}
          </p>
        </div>
      )}
    </article>
  );
}
