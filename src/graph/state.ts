import type { ActionStep, ApprovalStatus, PendingAction, RiskLevel } from "@/server/types";

export type GraphMessageRole = "user" | "assistant" | "system";
export type GraphNodeId =
  | "incident_parser"
  | "plan_summary"
  | "authorization_gate"
  | "resume_execution"
  | "execution_ready"
  | "execution_complete";

export type GraphExecutionStatus =
  | "planning"
  | "blocked_on_auth"
  | "ready_to_resume"
  | "ready_to_execute"
  | "completed"
  | "failed";

export type GraphMessage = {
  id: string;
  role: GraphMessageRole;
  content: string;
  createdAt: string;
};

export type GraphAuditContext = {
  incidentSummary: string;
  sourceUrl?: string;
  affectedProviders: string[];
  requiredScopes: string[];
  riskLevel: RiskLevel;
};

export type SentinelGraphState = {
  threadId: string;
  pendingActionId: string;
  currentNode: GraphNodeId;
  executionStatus: GraphExecutionStatus;
  authorizationStatus: ApprovalStatus;
  messages: GraphMessage[];
  rollbackPlan: ActionStep[];
  proposedActions: ActionStep[];
  auditContext: GraphAuditContext;
  createdAt: string;
  updatedAt: string;
  lastResumedAt?: string;
};

function buildPlanSummary(action: PendingAction) {
  return action.proposedActions
    .map((step, index) => `${index + 1}. ${step.title} - ${step.description}`)
    .join("\n");
}

function getExecutionStatus(action: PendingAction): GraphExecutionStatus {
  if (action.status === "executed") {
    return "completed";
  }

  if (action.status === "resumed") {
    return "ready_to_execute";
  }

  if (action.approvalStatus === "approved") {
    return "ready_to_resume";
  }

  if (
    action.approvalStatus === "denied" ||
    action.approvalStatus === "error" ||
    action.approvalStatus === "expired" ||
    action.status === "failed"
  ) {
    return "failed";
  }

  return "blocked_on_auth";
}

function getCurrentNode(executionStatus: GraphExecutionStatus): GraphNodeId {
  switch (executionStatus) {
    case "completed":
      return "execution_complete";
    case "ready_to_execute":
      return "execution_ready";
    case "ready_to_resume":
      return "resume_execution";
    case "failed":
      return "authorization_gate";
    case "planning":
      return "plan_summary";
    case "blocked_on_auth":
    default:
      return "authorization_gate";
  }
}

export function createGraphStateFromPendingAction(action: PendingAction): SentinelGraphState {
  const executionStatus = getExecutionStatus(action);
  const now = new Date().toISOString();

  return {
    threadId: action.threadId,
    pendingActionId: action.id,
    currentNode: getCurrentNode(executionStatus),
    executionStatus,
    authorizationStatus: action.approvalStatus,
    messages: [
      {
        id: crypto.randomUUID(),
        role: "user",
        content: action.sourceText,
        createdAt: action.createdAt
      },
      {
        id: crypto.randomUUID(),
        role: "assistant",
        content: `Proposed remediation plan:\n${buildPlanSummary(action)}`,
        createdAt: action.createdAt
      }
    ],
    rollbackPlan: action.rollbackPlan,
    proposedActions: action.proposedActions,
    auditContext: {
      incidentSummary: action.incidentSummary,
      sourceUrl: action.sourceUrl,
      affectedProviders: action.affectedProviders,
      requiredScopes: action.requiredScopes,
      riskLevel: action.riskLevel
    },
    createdAt: now,
    updatedAt: now,
    lastResumedAt:
      action.status === "resumed" || action.status === "executed"
        ? action.updatedAt
        : undefined
  };
}

export function syncGraphStateWithPendingAction(
  state: SentinelGraphState,
  action: PendingAction
): SentinelGraphState {
  const executionStatus = getExecutionStatus(action);

  return {
    ...state,
    pendingActionId: action.id,
    currentNode: getCurrentNode(executionStatus),
    executionStatus,
    authorizationStatus: action.approvalStatus,
    rollbackPlan: action.rollbackPlan,
    proposedActions: action.proposedActions,
    auditContext: {
      incidentSummary: action.incidentSummary,
      sourceUrl: action.sourceUrl,
      affectedProviders: action.affectedProviders,
      requiredScopes: action.requiredScopes,
      riskLevel: action.riskLevel
    },
    updatedAt: new Date().toISOString(),
    lastResumedAt:
      action.status === "resumed" || action.status === "executed"
        ? action.updatedAt
        : state.lastResumedAt
  };
}
