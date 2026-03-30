import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { Redis } from "@upstash/redis";

import { env } from "@/server/env";

type FileStoreRecord = {
  value: string;
  expiresAt?: number;
};

const localStoreDirectory = join(process.cwd(), ".sentinel-cache");

function getRedisClient() {
  if (!env.upstashRedisRestUrl || !env.upstashRedisRestToken) {
    return null;
  }

  return new Redis({
    url: env.upstashRedisRestUrl,
    token: env.upstashRedisRestToken
  });
}

function getLocalStorePath(key: string) {
  return join(localStoreDirectory, `${Buffer.from(key).toString("base64url")}.json`);
}

async function writeLocalValue(key: string, value: string, ttlSeconds: number) {
  const record: FileStoreRecord = {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000
  };

  await mkdir(localStoreDirectory, { recursive: true });
  await writeFile(getLocalStorePath(key), JSON.stringify(record), "utf8");
}

async function readLocalValue(key: string) {
  try {
    const raw = await readFile(getLocalStorePath(key), "utf8");
    const record = JSON.parse(raw) as FileStoreRecord;

    if (record.expiresAt && Date.now() > record.expiresAt) {
      await rm(getLocalStorePath(key), { force: true });
      return null;
    }

    return record.value;
  } catch {
    return null;
  }
}

async function deleteLocalValue(key: string) {
  await rm(getLocalStorePath(key), { force: true });
}

export async function writeJson<T>(key: string, value: T, ttlSeconds: number) {
  const payload = JSON.stringify(value);
  const redis = getRedisClient();

  if (redis) {
    await redis.set(key, payload, { ex: ttlSeconds });
    return;
  }

  await writeLocalValue(key, payload, ttlSeconds);
}

export async function readJson<T>(key: string) {
  const redis = getRedisClient();
  const payload = redis ? await redis.get<string>(key) : await readLocalValue(key);

  if (!payload) {
    return null;
  }

  if (typeof payload === "string") {
    return JSON.parse(payload) as T;
  }

  return payload as T;
}

export async function deleteJson(key: string) {
  const redis = getRedisClient();

  if (redis) {
    await redis.del(key);
    return;
  }

  await deleteLocalValue(key);
}
