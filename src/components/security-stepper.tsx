"use client";

import type { SentinelGraphState } from "@/graph/state";
import type { PendingAction, TokenVaultInterruption } from "@/server/types";

type StepTone = "idle" | "current" | "done" | "blocked";

type SecurityStepperProps = {
  pendingAction: PendingAction | null;
  graphState: SentinelGraphState | null;
  interruption: TokenVaultInterruption | null;
};

type StepDefinition = {
  id: string;
  title: string;
  caption: string;
  tone: StepTone;
};

function getStepDefinitions(
  pendingAction: PendingAction | null,
  graphState: SentinelGraphState | null,
  interruption: TokenVaultInterruption | null
): StepDefinition[] {
  const hasPendingAction = Boolean(pendingAction);
  const isApproved = pendingAction?.approvalStatus === "approved";
  const hasExecutionSummary = Boolean(pendingAction?.executionSummary);
  const hasExecutionInterrupt = Boolean(
    pendingAction?.auditTrail.some((event) => event.type === "execution_interrupted")
  );
  const hasConnectedAccountApproval =
    hasExecutionSummary || (hasExecutionInterrupt && !interruption);
  const readyToExecute = graphState?.executionStatus === "ready_to_execute";

  return [
    {
      id: "intake",
      title: "Incident intake",
      caption: hasPendingAction ? "Dangerous action chain proposed." : "Waiting for the incident report.",
      tone: hasPendingAction ? "done" : "current"
    },
    {
      id: "step-up",
      title: "Step-up auth",
      caption: isApproved
        ? "Human approval returned from Auth0."
        : hasPendingAction
          ? "The write path is sealed until approval."
          : "No approval request yet.",
      tone: !hasPendingAction
        ? "idle"
        : pendingAction?.approvalStatus === "denied" || pendingAction?.approvalStatus === "error"
          ? "blocked"
          : isApproved
            ? "done"
            : "current"
    },
    {
      id: "connect",
      title: "Connected account",
      caption: interruption
        ? `Auth0 is waiting for ${interruption.connection}.`
        : hasConnectedAccountApproval
          ? "Provider connection returned to the same thread."
          : "This stage appears only if Token Vault needs a provider reconnect.",
      tone: interruption ? "blocked" : hasConnectedAccountApproval ? "done" : isApproved ? "current" : "idle"
    },
    {
      id: "blind-proxy",
      title: "Blind proxy execute",
      caption: hasExecutionSummary
        ? "The proxy injected credentials at runtime."
        : interruption
          ? "Execution paused before credentials could be resolved."
          : readyToExecute
            ? "The workflow is armed and ready to write."
            : "The proxy is still locked behind earlier stages.",
      tone: hasExecutionSummary ? "done" : interruption ? "blocked" : readyToExecute ? "current" : "idle"
    },
    {
      id: "proof",
      title: "Audit proof",
      caption: hasExecutionSummary
        ? "The trail now proves auth, restore, injection, and write success."
        : hasPendingAction
          ? "The timeline is already capturing the chain of custody."
          : "No proof trail yet.",
      tone: hasExecutionSummary ? "done" : hasPendingAction ? "current" : "idle"
    }
  ];
}

export function SecurityStepper({
  pendingAction,
  graphState,
  interruption
}: SecurityStepperProps) {
  const steps = getStepDefinitions(pendingAction, graphState, interruption);

  return (
    <section className="security-stepper">
      <div className="security-stepper-header">
        <div>
          <p className="eyebrow">Security Journey</p>
          <h2>Make the hidden control plane legible.</h2>
        </div>
        <p>
          Follow the full control path in one sweep: intent, approval, interruption,
          blind execution, and evidence.
        </p>
      </div>
      <ol className="security-stepper-list">
        {steps.map((step, index) => (
          <li key={step.id} className={`security-step security-step-${step.tone}`.trim()}>
            <span className="security-step-index">{index + 1}</span>
            <div className="security-step-copy">
              <strong>{step.title}</strong>
              <p>{step.caption}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
