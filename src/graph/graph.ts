import { authorizationGateNode, resumeExecutionNode } from "@/graph/nodes";
import {
  createGraphStateFromPendingAction,
  syncGraphStateWithPendingAction,
  type SentinelGraphState
} from "@/graph/state";
import { getGraphCheckpoint, saveGraphCheckpoint } from "@/server/graph-checkpoints";
import type { PendingAction } from "@/server/types";

export async function syncGraphCheckpointFromPendingAction(action: PendingAction) {
  const existingCheckpoint = await getGraphCheckpoint(action.threadId, action.id);

  const nextState = existingCheckpoint
    ? syncGraphStateWithPendingAction(existingCheckpoint, action)
    : createGraphStateFromPendingAction(action);

  const gatedState = authorizationGateNode(nextState);
  await saveGraphCheckpoint(gatedState);
  return gatedState;
}

export async function resumeApprovedGraph(action: PendingAction): Promise<SentinelGraphState> {
  const checkpoint = await syncGraphCheckpointFromPendingAction(action);

  if (checkpoint.authorizationStatus !== "approved") {
    throw new Error("The graph cannot resume before authorization is approved.");
  }

  const resumedState = resumeExecutionNode(checkpoint);
  await saveGraphCheckpoint(resumedState);
  return resumedState;
}
