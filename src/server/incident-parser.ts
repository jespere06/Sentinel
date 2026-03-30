import type { IncidentInput, PendingAction } from "@/server/types";

import { createAuditEvent } from "@/server/audit-log";

export function buildPendingAction(input: IncidentInput, providerName: string): PendingAction {
  const now = new Date().toISOString();
  const threadId = crypto.randomUUID();
  const pendingActionId = crypto.randomUUID();

  const normalized = input.incident.trim();
  const mentionsSecret =
    /secret|credential|token|leak|leaked|exposed|rotate/i.test(normalized);

  const incidentSummary = mentionsSecret
    ? "Leaked production secret requires coordinated rotation."
    : "High-risk incident requires approval before any write actions.";

  const proposedActions = mentionsSecret
    ? [
        {
          title: "Rotate the GitHub secret",
          description: "Replace the leaked secret in the affected repository."
        },
        {
          title: "Update the Vercel environment variable",
          description: "Push the new value into production and preview environments."
        },
        {
          title: "Trigger a redeploy",
          description: "Roll forward with the new credential and close the exposure window."
        }
      ]
    : [
        {
          title: "Review the incident details",
          description: "Normalize the event into a scoped remediation plan."
        },
        {
          title: "Require explicit approval",
          description: "Pause before any write operation so the user can verify intent."
        }
      ];

  const rollbackPlan = [
    {
      title: "Keep the previous value reference",
      description: "Store enough metadata to roll back the last write if the redeploy fails."
    },
    {
      title: "Stop after the first provider failure",
      description: "Prevent partial multi-provider execution without an explicit resume decision."
    }
  ];

  return {
    id: pendingActionId,
    threadId,
    incidentSummary,
    sourceText: normalized,
    sourceUrl: input.sourceUrl,
    riskLevel: "high",
    affectedProviders: mentionsSecret ? ["github", "vercel"] : ["github"],
    requiredScopes: mentionsSecret
      ? ["github.secrets.write", "vercel.project.write", "vercel.deployment.write"]
      : ["github.secrets.write"],
    proposedActions,
    rollbackPlan,
    approvalStatus: "required",
    status: "awaiting_auth",
    providerName,
    createdAt: now,
    updatedAt: now,
    auditTrail: [
      createAuditEvent({
        type: "request_received",
        message: "Incident received and normalized into a pending action."
      }),
      createAuditEvent({
        type: "action_proposed",
        message: "Sentinel proposed a high-risk remediation plan with rollback steps."
      }),
      createAuditEvent({
        type: "auth_required",
        message: "Step-up authorization is required before dangerous writes."
      })
    ]
  };
}
