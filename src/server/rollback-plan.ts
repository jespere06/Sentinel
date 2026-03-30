import type { PendingAction, RollbackLedgerEntry } from "@/server/types";

export function buildRollbackLedger(
  action: PendingAction,
  generatedSecretPreview: string,
  options?: {
    skipVercelDeploy?: boolean;
  }
): RollbackLedgerEntry[] {
  const entries: RollbackLedgerEntry[] = [
    {
      id: crypto.randomUUID(),
      title: "Restore GitHub secret",
      description: `Keep a rollback reference for the previous GitHub secret before applying the rotated value (${generatedSecretPreview}).`,
      status: "prepared"
    },
    {
      id: crypto.randomUUID(),
      title: "Restore Vercel environment value",
      description: "Capture the old Vercel environment variable value before the upsert step.",
      status: "prepared"
    }
  ];

  entries.push(
    {
      id: crypto.randomUUID(),
      title: "Redeploy previous production state",
      description: `Hold enough context to reverse the deployment if the remediation workflow causes a regression in thread ${action.threadId.slice(
        0,
        8
      )}.`,
      status: options?.skipVercelDeploy ? "not_needed" : "prepared"
    }
  );

  return entries;
}
