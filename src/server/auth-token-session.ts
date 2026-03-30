import { deleteJson, readJson, writeJson } from "@/server/kv-store";

const AUTH_TOKEN_SESSION_TTL_SECONDS = 60 * 60 * 6;
const AUTH_TOKEN_SESSION_PREFIX = "auth-token-session";

export type AuthTokenSessionRecord = {
  threadId: string;
  pendingActionId: string;
  providerName: string;
  accessToken?: string;
  refreshToken?: string;
  idToken?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
};

function getAuthTokenSessionKey(threadId: string) {
  return `${AUTH_TOKEN_SESSION_PREFIX}:${threadId}`;
}

export async function saveAuthTokenSession(session: AuthTokenSessionRecord) {
  await writeJson(
    getAuthTokenSessionKey(session.threadId),
    session,
    AUTH_TOKEN_SESSION_TTL_SECONDS
  );
}

export async function getAuthTokenSession(threadId: string) {
  return readJson<AuthTokenSessionRecord>(getAuthTokenSessionKey(threadId));
}

export async function deleteAuthTokenSession(threadId: string) {
  await deleteJson(getAuthTokenSessionKey(threadId));
}
