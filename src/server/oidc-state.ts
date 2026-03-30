import { createHmac, timingSafeEqual } from "node:crypto";

import { env } from "@/server/env";
import type { OidcStatePayload } from "@/server/types";

const STATE_TTL_MS = 1000 * 60 * 20;

function base64UrlEncode(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(payload: string) {
  return createHmac("sha256", env.oidcStateSecret).update(payload).digest("base64url");
}

export function createSignedOidcState(
  threadId: string,
  pendingActionId: string,
  returnTo: string
) {
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + STATE_TTL_MS);

  const payload: OidcStatePayload = {
    bridgeId: crypto.randomUUID(),
    threadId,
    pendingActionId,
    returnTo,
    issuedAt: issuedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    nonce: crypto.randomUUID()
  };

  const payloadSegment = base64UrlEncode(JSON.stringify(payload));
  const signatureSegment = signPayload(payloadSegment);

  return {
    signedState: `${payloadSegment}.${signatureSegment}`,
    payload
  };
}

export function verifySignedOidcState(signedState: string) {
  const [payloadSegment, signatureSegment] = signedState.split(".");

  if (!payloadSegment || !signatureSegment) {
    throw new Error("Malformed OIDC state.");
  }

  const expectedSignature = signPayload(payloadSegment);
  const providedSignature = Buffer.from(signatureSegment);
  const expectedSignatureBytes = Buffer.from(expectedSignature);

  if (
    providedSignature.length !== expectedSignatureBytes.length ||
    !timingSafeEqual(providedSignature, expectedSignatureBytes)
  ) {
    throw new Error("OIDC state signature mismatch.");
  }

  const payload = JSON.parse(base64UrlDecode(payloadSegment)) as OidcStatePayload;

  if (Date.now() > new Date(payload.expiresAt).getTime()) {
    throw new Error("OIDC state has expired.");
  }

  return payload;
}
