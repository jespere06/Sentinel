import type { SentinelGraphState } from "@/graph/state";

function createAssistantMessage(content: string) {
  return {
    id: crypto.randomUUID(),
    role: "assistant" as const,
    content,
    createdAt: new Date().toISOString()
  };
}

export function authorizationGateNode(state: SentinelGraphState): SentinelGraphState {
  if (
    state.authorizationStatus === "denied" ||
    state.authorizationStatus === "error" ||
    state.authorizationStatus === "expired"
  ) {
    return {
      ...state,
      currentNode: "authorization_gate",
      executionStatus: "failed",
      updatedAt: new Date().toISOString()
    };
  }

  if (state.authorizationStatus === "approved") {
    if (state.executionStatus === "completed") {
      return {
        ...state,
        currentNode: "execution_complete",
        executionStatus: "completed",
        updatedAt: new Date().toISOString()
      };
    }

    return {
      ...state,
      currentNode:
        state.executionStatus === "ready_to_execute" ? "execution_ready" : "resume_execution",
      executionStatus:
        state.executionStatus === "ready_to_execute" ? "ready_to_execute" : "ready_to_resume",
      updatedAt: new Date().toISOString()
    };
  }

  return {
    ...state,
    currentNode: "authorization_gate",
    executionStatus: "blocked_on_auth",
    updatedAt: new Date().toISOString()
  };
}

export function resumeExecutionNode(state: SentinelGraphState): SentinelGraphState {
  if (state.authorizationStatus !== "approved") {
    throw new Error("Authorization must be approved before the graph can resume.");
  }

  return {
    ...state,
    currentNode: "execution_ready",
    executionStatus: "ready_to_execute",
    updatedAt: new Date().toISOString(),
    lastResumedAt: new Date().toISOString(),
    messages: [
      ...state.messages,
      createAssistantMessage(
        "Authorization verified. The graph checkpoint has resumed and the execution scaffold is now ready for the provider write path."
      )
    ]
  };
}
