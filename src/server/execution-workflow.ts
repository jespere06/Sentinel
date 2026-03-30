import { buildRollbackLedger } from "@/server/rollback-plan";
import { env, isGithubExecutionConfigured, isVercelExecutionConfigured } from "@/server/env";
import {
  getExecutionIdempotencyKey,
  getIdempotencyResult,
  saveIdempotencyResult
} from "@/server/idempotency";
import { githubUpdateSecret } from "@/tools/github-update-secret";
import { vercelDeploy } from "@/tools/vercel-deploy";
import { vercelUpdateEnv } from "@/tools/vercel-update-env";
import type {
  ExecutionMode,
  ExecutionSummary,
  PendingAction,
  ToolExecutionRecord
} from "@/server/types";

function generateRotatedSecretValue() {
  return `sentinel_${crypto.randomUUID().replaceAll("-", "")}`;
}

function buildSecretPreview(secretValue: string) {
  return `sentinel_${secretValue.slice(-6)}`;
}

function resolveWorkflowMode(): ExecutionMode {
  if (env.toolingMode === "mock") {
    return "mock";
  }

  if (env.toolingMode === "real") {
    return "real";
  }

  return isGithubExecutionConfigured() && isVercelExecutionConfigured() ? "real" : "mock";
}

export async function executePendingActionWorkflow(action: PendingAction) {
  const idempotencyKey = getExecutionIdempotencyKey(action.threadId, action.id);
  const cachedSummary = await getIdempotencyResult<ExecutionSummary>(idempotencyKey);

  if (cachedSummary) {
    return {
      executionSummary: cachedSummary,
      idempotencyKey,
      reused: true as const
    };
  }

  const startedAt = new Date().toISOString();
  const rotatedSecretValue = generateRotatedSecretValue();
  const generatedSecretPreview = buildSecretPreview(rotatedSecretValue);
  const rollbackLedger = buildRollbackLedger(action, generatedSecretPreview, {
    skipVercelDeploy: env.skipVercelDeploy
  });
  const mode = resolveWorkflowMode();
  const steps: ToolExecutionRecord[] = [];

  steps.push(
    await githubUpdateSecret({ secretValue: rotatedSecretValue, threadId: action.threadId })
  );
  steps.push(await vercelUpdateEnv({ secretValue: rotatedSecretValue }));

  if (!env.skipVercelDeploy) {
    steps.push(await vercelDeploy());
  }

  const executionSummary: ExecutionSummary = {
    idempotencyKey,
    mode,
    generatedSecretPreview,
    startedAt,
    completedAt: new Date().toISOString(),
    steps,
    rollbackLedger
  };

  await saveIdempotencyResult(idempotencyKey, executionSummary);

  return {
    executionSummary,
    idempotencyKey,
    reused: false as const
  };
}
