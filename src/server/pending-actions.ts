import { createAuditEvent } from "@/server/audit-log";
import { writeJson, readJson } from "@/server/kv-store";
import type { AuthorizationCompletion, ExecutionSummary, PendingAction } from "@/server/types";

const PENDING_ACTION_TTL_SECONDS = 60 * 60 * 6;
const PENDING_ACTION_PREFIX = "pending-action";

function getPendingActionKey(threadId: string, pendingActionId: string) {
  return `${PENDING_ACTION_PREFIX}:${threadId}:${pendingActionId}`;
}

export async function savePendingAction(action: PendingAction) {
  await writeJson(
    getPendingActionKey(action.threadId, action.id),
    action,
    PENDING_ACTION_TTL_SECONDS
  );
}

export async function getPendingAction(threadId: string, pendingActionId: string) {
  return readJson<PendingAction>(getPendingActionKey(threadId, pendingActionId));
}

export async function recordAuthorizationSuccess(
  action: PendingAction,
  result: AuthorizationCompletion
) {
  const updatedAction: PendingAction = {
    ...action,
    approvalStatus: "approved",
    status: "ready_to_resume",
    approvedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    approvalMetadata: {
      authorizationCodeReceived: result.authorizationCodeReceived,
      tokenExchangeCompleted: result.tokenExchangeCompleted,
      expiresAt: result.expiresAt,
      subject: result.subject,
      scopes: result.scopes
    },
    auditTrail: [
      ...action.auditTrail,
      createAuditEvent({
        type: "auth_callback_received",
        message: "Auth callback received and validated against the signed state."
      }),
      createAuditEvent({
        type: "auth_approved",
        message: "Authorization succeeded and the thread is ready to resume."
      }),
      createAuditEvent({
        type: "resume_ready",
        message: "Pending action restored with the same logical thread identifier."
      })
    ]
  };

  await savePendingAction(updatedAction);
  return updatedAction;
}

export async function recordAuthorizationFailure(
  action: PendingAction,
  status: "denied" | "error" | "expired",
  message: string
) {
  const eventType =
    status === "denied"
      ? "auth_denied"
      : status === "expired"
        ? "auth_error"
        : "auth_error";

  const updatedAction: PendingAction = {
    ...action,
    approvalStatus: status,
    status: "failed",
    lastError: message,
    updatedAt: new Date().toISOString(),
    auditTrail: [
      ...action.auditTrail,
      createAuditEvent({
        type: "auth_callback_received",
        message: "Auth callback received but the flow could not continue cleanly."
      }),
      createAuditEvent({
        type: eventType,
        message
      })
    ]
  };

  await savePendingAction(updatedAction);
  return updatedAction;
}

export async function recordGraphResume(action: PendingAction) {
  const updatedAction: PendingAction = {
    ...action,
    status: "resumed",
    updatedAt: new Date().toISOString(),
    auditTrail: [
      ...action.auditTrail,
      createAuditEvent({
        type: "graph_resumed",
        message: "Graph checkpoint resumed after successful authorization."
      }),
      createAuditEvent({
        type: "execution_ready",
        message: "Execution scaffold is ready for the provider write path."
      })
    ]
  };

  await savePendingAction(updatedAction);
  return updatedAction;
}

export async function recordExecutionSuccess(
  action: PendingAction,
  executionSummary: ExecutionSummary,
  reused: boolean
) {
  const stepEvents = executionSummary.steps.flatMap((step) => [
    createAuditEvent({
      type: "manifest_approved",
      message: `Security manifest approved ${step.toolId} for ${step.destinationDomain}.`
    }),
    createAuditEvent({
      type: "proxy_injected",
      message: `Controlled proxy executed ${step.toolId} in ${step.mode} mode without exposing provider credentials.`
    }),
    createAuditEvent({
      type: "provider_write_succeeded",
      message: step.summary
    })
  ]);

  const updatedAction: PendingAction = {
    ...action,
    status: "executed",
    updatedAt: new Date().toISOString(),
    executionSummary,
    lastError: undefined,
    auditTrail: [
      ...action.auditTrail,
      ...(reused
        ? [
            createAuditEvent({
              type: "idempotency_reused",
              message: `Execution reused idempotency key ${executionSummary.idempotencyKey}.`
            })
          ]
        : [
            createAuditEvent({
              type: "execution_started",
              message: `Secure execution started with idempotency key ${executionSummary.idempotencyKey}.`
            })
          ]),
      ...stepEvents,
      createAuditEvent({
        type: "execution_completed",
        message: "Secure execution completed and the workflow is ready for demo playback."
      })
    ]
  };

  await savePendingAction(updatedAction);
  return updatedAction;
}

export async function recordExecutionInterruption(action: PendingAction, message: string) {
  const updatedAction: PendingAction = {
    ...action,
    updatedAt: new Date().toISOString(),
    lastError: message,
    auditTrail: [
      ...action.auditTrail,
      createAuditEvent({
        type: "execution_interrupted",
        message
      })
    ]
  };

  await savePendingAction(updatedAction);
  return updatedAction;
}

export async function recordExecutionFailure(action: PendingAction, message: string) {
  const updatedAction: PendingAction = {
    ...action,
    status: "failed",
    lastError: message,
    updatedAt: new Date().toISOString(),
    auditTrail: [
      ...action.auditTrail,
      createAuditEvent({
        type: "execution_started",
        message: "Secure execution started but did not finish cleanly."
      }),
      createAuditEvent({
        type: "execution_failed",
        message
      })
    ]
  };

  await savePendingAction(updatedAction);
  return updatedAction;
}
