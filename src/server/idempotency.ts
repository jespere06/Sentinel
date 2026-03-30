import { readJson, writeJson } from "@/server/kv-store";

const IDEMPOTENCY_PREFIX = "idempotency";
const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 6;

type IdempotencyRecord<T> = {
  key: string;
  createdAt: string;
  result: T;
};

function getIdempotencyStorageKey(key: string) {
  return `${IDEMPOTENCY_PREFIX}:${key}`;
}

export function getExecutionIdempotencyKey(threadId: string, pendingActionId: string) {
  return `execute:${threadId}:${pendingActionId}`;
}

export async function getIdempotencyResult<T>(key: string) {
  const record = await readJson<IdempotencyRecord<T>>(getIdempotencyStorageKey(key));
  return record?.result ?? null;
}

export async function saveIdempotencyResult<T>(key: string, result: T) {
  await writeJson(
    getIdempotencyStorageKey(key),
    {
      key,
      createdAt: new Date().toISOString(),
      result
    },
    IDEMPOTENCY_TTL_SECONDS
  );
}
