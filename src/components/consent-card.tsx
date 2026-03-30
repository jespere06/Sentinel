import type { PendingAction } from "@/server/types";

type ConsentCardProps = {
  pendingAction: PendingAction;
  approvalUrl: string;
};

function getStatusCopy(pendingAction: PendingAction) {
  switch (pendingAction.approvalStatus) {
    case "approved":
      return "Authorization completed. The thread is ready to resume from the same pending action.";
    case "denied":
      return pendingAction.lastError ?? "Authorization was denied.";
    case "error":
      return pendingAction.lastError ?? "The callback failed before the thread could resume.";
    case "expired":
      return pendingAction.lastError ?? "The saved auth bridge expired before callback.";
    case "required":
    default:
      return "Step-up authorization is required before Sentinel can perform any high-risk write.";
  }
}

export function ConsentCard({ pendingAction, approvalUrl }: ConsentCardProps) {
  const canApprove = pendingAction.approvalStatus === "required";
  const providerPill =
    pendingAction.providerName === "mock" ? "Mock Vault" : "Auth0 Vault Provider";

  return (
    <article className="consent-card">
      <div className="pill-row">
        <span className="pill">Risk: {pendingAction.riskLevel}</span>
        <span className="pill">Auth: {pendingAction.approvalStatus}</span>
        <span className="pill pill-auth0-soft">{providerPill}</span>
      </div>
      <div className="stage-panel">
        <span className="stage-number">Stage 1</span>
        <div>
          <h4>Human approval gate</h4>
          <p>The plan exists, but Sentinel cannot cross the write boundary until step-up auth returns.</p>
        </div>
      </div>
      <h3>{pendingAction.incidentSummary}</h3>
      <p>{getStatusCopy(pendingAction)}</p>
      <p>
        Sentinel wants to touch <strong>{pendingAction.affectedProviders.join(" + ")}</strong>{" "}
        and requires these provider permissions:{" "}
        <strong>{pendingAction.requiredScopes.join(", ")}</strong>.
      </p>
      <ul>
        {pendingAction.rollbackPlan.map((step) => (
          <li key={step.title}>
            <strong>{step.title}:</strong> {step.description}
          </li>
        ))}
      </ul>
      <div className="button-row">
        {canApprove ? (
          <a className="auth0-primary-button" href={approvalUrl}>
            Approve with {pendingAction.providerName === "mock" ? "Mock flow" : "Auth0"}
          </a>
        ) : null}
        <span className="pill">Thread: {pendingAction.threadId.slice(0, 8)}</span>
      </div>
    </article>
  );
}
