"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { ConsentCard } from "@/components/consent-card";
import { ExecutionCard } from "@/components/execution-card";
import { GraphCard } from "@/components/graph-card";
import { SecurityStepper } from "@/components/security-stepper";
import type { SentinelGraphState } from "@/graph/state";
import type { PendingAction, TokenVaultInterruption } from "@/server/types";

type PendingActionResponse = {
  pendingAction: PendingAction;
  graphState: SentinelGraphState;
  approvalUrl: string;
  returnUrl: string;
  interruption?: TokenVaultInterruption;
};

function getAuditEventPresentation(type: string) {
  if (type.startsWith("auth_") || type === "resume_ready") {
    return {
      badge: "Auth0",
      className: "timeline-entry timeline-entry-auth0"
    };
  }

  if (
    type === "manifest_approved" ||
    type === "proxy_injected" ||
    type === "provider_write_succeeded"
  ) {
    return {
      badge: "Proxy",
      className: "timeline-entry timeline-entry-proxy"
    };
  }

  if (type === "execution_interrupted") {
    return {
      badge: "Vault",
      className: "timeline-entry timeline-entry-warning"
    };
  }

  if (type.startsWith("execution_") || type === "graph_resumed" || type === "execution_ready") {
    return {
      badge: "Flow",
      className: "timeline-entry timeline-entry-flow"
    };
  }

  return {
    badge: "Trace",
    className: "timeline-entry"
  };
}

function getStatusTone(status: string | null) {
  switch (status) {
    case "approved":
      return "status-success";
    case "denied":
      return "status-warning";
    case "error":
    case "expired":
      return "status-error";
    default:
      return "";
  }
}

export function ChatShell() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [incident, setIncident] = useState(
    "Rotate the leaked production secret reported in GitHub issue #182 and sync the new value to Vercel."
  );
  const [sourceUrl, setSourceUrl] = useState("https://github.com/acme/sentinel/issues/182");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [graphState, setGraphState] = useState<SentinelGraphState | null>(null);
  const [approvalUrl, setApprovalUrl] = useState<string>("");
  const [isPending, startTransition] = useTransition();
  const [isResuming, startResumeTransition] = useTransition();
  const [isExecuting, startExecuteTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [interruption, setInterruption] = useState<TokenVaultInterruption | null>(null);

  const authStatus = searchParams.get("auth");
  const authMessage = searchParams.get("message");
  const connectedAccountStatus = searchParams.get("connected_account");
  const connectedAccountConnection = searchParams.get("connection");
  const threadId = searchParams.get("threadId");
  const pendingActionId = searchParams.get("pendingActionId");

  useEffect(() => {
    if (!threadId || !pendingActionId) {
      return;
    }

    let isActive = true;

    void (async () => {
      const response = await fetch(
        `/api/pending-actions?threadId=${encodeURIComponent(
          threadId
        )}&pendingActionId=${encodeURIComponent(pendingActionId)}`,
        {
          cache: "no-store"
        }
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;

        if (isActive) {
          setError(payload?.error ?? "Could not restore the pending action.");
        }

        return;
      }

      const payload = (await response.json()) as PendingActionResponse;

      if (!isActive) {
        return;
      }

      setPendingAction(payload.pendingAction);
      setGraphState(payload.graphState);
      setApprovalUrl(payload.approvalUrl);
      setInterruption(payload.interruption ?? null);
      setError(null);
    })();

    return () => {
      isActive = false;
    };
  }, [pendingActionId, threadId]);

  const statusBanner = useMemo(() => {
    if (connectedAccountStatus) {
      const connectionLabel = connectedAccountConnection ?? "connected account";
      const statusCopy =
        connectedAccountStatus === "approved"
          ? `${connectionLabel} is now connected in Auth0. You can retry the secure workflow.`
          : authMessage ?? `Auth0 could not connect ${connectionLabel}.`;

      return (
        <p
          className={`status-banner ${
            connectedAccountStatus === "approved" ? "status-success" : "status-error"
          }`.trim()}
        >
          {statusCopy}
        </p>
      );
    }

    if (!authStatus) {
      return null;
    }

    const statusCopy =
      authStatus === "approved"
        ? "Authorization approved and the pending action was restored."
        : authMessage ?? "The authorization flow completed with a non-success state.";

    return (
      <p className={`status-banner ${getStatusTone(authStatus)}`.trim()}>{statusCopy}</p>
    );
  }, [authMessage, authStatus, connectedAccountConnection, connectedAccountStatus]);

  const latestEvent = pendingAction?.auditTrail.at(-1);
  const securityHeadline = interruption
    ? `Awaiting ${interruption.connection} reconnect`
    : pendingAction?.executionSummary
      ? "Blind proxy proved"
      : graphState?.executionStatus === "ready_to_execute"
        ? "Secure workflow armed"
        : pendingAction
          ? "Waiting on the next gate"
          : "No active proof yet";

  const handleSubmit = async () => {
    setError(null);

    const response = await fetch("/api/pending-actions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        incident,
        sourceUrl
      })
    });

    const payload = (await response.json()) as
      | PendingActionResponse
      | {
          error: string;
        };

    if (!response.ok || !("pendingAction" in payload)) {
      setError("error" in payload ? payload.error : "Failed to create the pending action.");
      return;
    }

    setPendingAction(payload.pendingAction);
    setGraphState(payload.graphState);
    setApprovalUrl(payload.approvalUrl);
    setInterruption(null);
    router.replace(
      `/?threadId=${encodeURIComponent(payload.pendingAction.threadId)}&pendingActionId=${encodeURIComponent(
        payload.pendingAction.id
      )}`
    );
  };

  const handleResumeGraph = async () => {
    if (!pendingAction) {
      return;
    }

    setError(null);
    setInterruption(null);

    const response = await fetch("/api/graph/resume", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        threadId: pendingAction.threadId,
        pendingActionId: pendingAction.id
      })
    });

    const payload = (await response.json()) as
      | PendingActionResponse
      | {
          error: string;
        };

    if (!response.ok || !("pendingAction" in payload)) {
      setError("error" in payload ? payload.error : "Failed to resume the graph scaffold.");
      return;
    }

    setPendingAction(payload.pendingAction);
    setGraphState(payload.graphState);
    setApprovalUrl(payload.approvalUrl);
    setInterruption(payload.interruption ?? null);
  };

  const handleExecute = async () => {
    if (!pendingAction) {
      return;
    }

    setError(null);
    setInterruption(null);

    const response = await fetch("/api/execution/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        threadId: pendingAction.threadId,
        pendingActionId: pendingAction.id
      })
    });

    const payload = (await response.json()) as
      | PendingActionResponse
      | {
          error: string;
        };

    if (!response.ok || !("pendingAction" in payload)) {
      if ("pendingAction" in payload) {
        setPendingAction(payload.pendingAction);
        setGraphState(payload.graphState);
        setApprovalUrl(payload.interruption?.reauthorizationUrl ?? payload.approvalUrl);
        setInterruption(payload.interruption ?? null);
      }

      setError("error" in payload ? payload.error : "Failed to run the secure workflow.");
      return;
    }

    setPendingAction(payload.pendingAction);
    setGraphState(payload.graphState);
    setApprovalUrl(payload.approvalUrl);
    setInterruption(payload.interruption ?? null);
  };

  return (
    <div className="shell-stack">
      <SecurityStepper
        pendingAction={pendingAction}
        graphState={graphState}
        interruption={interruption}
      />
      <section className="shell-grid">
        <article className="shell-card">
          <p className="eyebrow">Incident Intake</p>
          <h2>Propose one dangerous action chain.</h2>
          <p>
            This shell turns incident text into a single pending action, then hands
            the flow over to Auth0 for approval before the write path exists.
          </p>
          {statusBanner}
          {error ? <p className="status-banner status-error">{error}</p> : null}
          <div className="intake-form">
            <label className="input-label">
              Incident text
              <textarea
                className="textarea"
                name="incident"
                value={incident}
                onChange={(event) => setIncident(event.target.value)}
              />
            </label>
            <label className="input-label">
              GitHub issue or source URL
              <input
                className="text-input"
                name="sourceUrl"
                value={sourceUrl}
                onChange={(event) => setSourceUrl(event.target.value)}
              />
            </label>
            <div className="button-row">
              <button
                className="primary-button"
                type="button"
                disabled={isPending}
                onClick={() => {
                  startTransition(() => {
                    void handleSubmit();
                  });
                }}
              >
                {isPending ? "Preparing flow..." : "Create pending action"}
              </button>
            </div>
          </div>
          {pendingAction ? (
            <ConsentCard pendingAction={pendingAction} approvalUrl={approvalUrl} />
          ) : null}
          {graphState ? (
            <GraphCard
              graphState={graphState}
              isResuming={isResuming}
              onResume={() => {
                startResumeTransition(() => {
                  void handleResumeGraph();
                });
              }}
            />
          ) : null}
          {pendingAction && graphState ? (
            <ExecutionCard
              pendingAction={pendingAction}
              graphState={graphState}
              isResuming={isResuming}
              isExecuting={isExecuting}
              interruption={interruption}
              onResume={() => {
                startResumeTransition(() => {
                  void handleResumeGraph();
                });
              }}
              onExecute={() => {
                startExecuteTransition(() => {
                  void handleExecute();
                });
              }}
            />
          ) : null}
        </article>
        <aside className="timeline-card">
          <p className="eyebrow">Audit Trail</p>
          <h2>Visible proof of auth and restore.</h2>
          {pendingAction ? (
            <>
              <div className="timeline-summary-grid">
                <section className="timeline-summary-card">
                  <span className="timeline-summary-label">Security headline</span>
                  <strong>{securityHeadline}</strong>
                  <p>
                    The right rail turns the hidden auth choreography into a readable chain of custody.
                  </p>
                </section>
                <section className="timeline-summary-card">
                  <span className="timeline-summary-label">Latest event</span>
                  <strong>{latestEvent?.message ?? "Waiting for the first checkpoint"}</strong>
                  <p>
                    {latestEvent
                      ? new Date(latestEvent.createdAt).toLocaleTimeString()
                      : "No timestamp yet"}
                  </p>
                </section>
              </div>
              <div className="meta-row">
                <span>Thread: {pendingAction.threadId}</span>
                <span>Status: {pendingAction.status}</span>
                {graphState ? <span>Graph: {graphState.executionStatus}</span> : null}
              </div>
              <ul className="timeline-list">
                {pendingAction.auditTrail.map((event) => {
                  const presentation = getAuditEventPresentation(event.type);

                  return (
                    <li key={event.id} className={presentation.className}>
                      <span className="timeline-badge">{presentation.badge}</span>
                      <span className="timeline-label">{event.message}</span>
                      <span className="timeline-meta">
                        {event.type} • {new Date(event.createdAt).toLocaleTimeString()}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="empty-state">
              <p>
                Create a pending action to preview the redirect, callback, and
                restore timeline.
              </p>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
