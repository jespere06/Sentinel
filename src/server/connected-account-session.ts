import { deleteJson, readJson, writeJson } from "@/server/kv-store";
import type { ConnectedAccountSessionRecord } from "@/server/types";

const CONNECTED_ACCOUNT_SESSION_PREFIX = "connected-account-session";
const CONNECTED_ACCOUNT_SESSION_TTL_SECONDS = 60 * 20;

function getConnectedAccountSessionKey(state: string) {
  return `${CONNECTED_ACCOUNT_SESSION_PREFIX}:${state}`;
}

export async function saveConnectedAccountSession(record: ConnectedAccountSessionRecord) {
  await writeJson(
    getConnectedAccountSessionKey(record.state),
    record,
    CONNECTED_ACCOUNT_SESSION_TTL_SECONDS
  );
}

export async function getConnectedAccountSession(state: string) {
  return readJson<ConnectedAccountSessionRecord>(getConnectedAccountSessionKey(state));
}

export async function deleteConnectedAccountSession(state: string) {
  await deleteJson(getConnectedAccountSessionKey(state));
}
