import { deleteJson, readJson, writeJson } from "@/server/kv-store";
import type { SessionBridgeRecord } from "@/server/types";

const SESSION_BRIDGE_PREFIX = "session-bridge";
const SESSION_BRIDGE_TTL_SECONDS = 60 * 20;

function getSessionBridgeKey(bridgeId: string) {
  return `${SESSION_BRIDGE_PREFIX}:${bridgeId}`;
}

export async function saveSessionBridge(record: SessionBridgeRecord) {
  await writeJson(getSessionBridgeKey(record.bridgeId), record, SESSION_BRIDGE_TTL_SECONDS);
}

export async function getSessionBridge(bridgeId: string) {
  return readJson<SessionBridgeRecord>(getSessionBridgeKey(bridgeId));
}

export async function deleteSessionBridge(bridgeId: string) {
  await deleteJson(getSessionBridgeKey(bridgeId));
}
