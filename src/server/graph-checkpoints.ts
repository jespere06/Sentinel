import { readJson, writeJson } from "@/server/kv-store";
import type { SentinelGraphState } from "@/graph/state";

const GRAPH_CHECKPOINT_PREFIX = "graph-checkpoint";
const GRAPH_CHECKPOINT_TTL_SECONDS = 60 * 60 * 6;

function getGraphCheckpointKey(threadId: string, pendingActionId: string) {
  return `${GRAPH_CHECKPOINT_PREFIX}:${threadId}:${pendingActionId}`;
}

export async function getGraphCheckpoint(threadId: string, pendingActionId: string) {
  return readJson<SentinelGraphState>(getGraphCheckpointKey(threadId, pendingActionId));
}

export async function saveGraphCheckpoint(state: SentinelGraphState) {
  await writeJson(
    getGraphCheckpointKey(state.threadId, state.pendingActionId),
    state,
    GRAPH_CHECKPOINT_TTL_SECONDS
  );
}
