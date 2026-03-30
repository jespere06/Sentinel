import type { AuditEvent, AuditEventType } from "@/server/types";

type CreateAuditEventInput = {
  type: AuditEventType;
  message: string;
  details?: Record<string, string>;
};

export function createAuditEvent(input: CreateAuditEventInput): AuditEvent {
  return {
    id: crypto.randomUUID(),
    type: input.type,
    message: input.message,
    details: input.details,
    createdAt: new Date().toISOString()
  };
}
