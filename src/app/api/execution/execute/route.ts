import { NextRequest, NextResponse } from "next/server";
import { TokenVaultInterrupt } from "@auth0/ai/interrupts";

import { syncGraphCheckpointFromPendingAction } from "@/graph/graph";
import { getPendingActionReturnUrl } from "@/server/env";
import { executePendingActionWorkflow } from "@/server/execution-workflow";
import {
  getPendingAction,
  recordExecutionInterruption,
  recordExecutionFailure,
  recordExecutionSuccess
} from "@/server/pending-actions";
import type { TokenVaultInterruption } from "@/server/types";

function buildTokenVaultInterruption(
  interrupt: TokenVaultInterrupt,
  threadId: string,
  pendingActionId: string
): TokenVaultInterruption {
  const reauthorizationUrl = new URL("/api/auth/connect-account/authorize", "http://localhost");
  reauthorizationUrl.searchParams.set("threadId", threadId);
  reauthorizationUrl.searchParams.set("pendingActionId", pendingActionId);
  reauthorizationUrl.searchParams.set("connection", interrupt.connection);

  for (const [key, value] of Object.entries(interrupt.authorizationParams ?? {})) {
    reauthorizationUrl.searchParams.set(key, value);
  }

  return {
    code: interrupt.code,
    message: interrupt.message,
    connection: interrupt.connection,
    scopes: interrupt.scopes,
    requiredScopes: interrupt.requiredScopes,
    authorizationParams: interrupt.authorizationParams ?? {},
    behavior: interrupt.behavior,
    reauthorizationUrl: `${reauthorizationUrl.pathname}${reauthorizationUrl.search}`
  };
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    threadId?: string;
    pendingActionId?: string;
  };

  if (!body.threadId || !body.pendingActionId) {
    return NextResponse.json(
      { error: "threadId and pendingActionId are required." },
      { status: 400 }
    );
  }

  const pendingAction = await getPendingAction(body.threadId, body.pendingActionId);

  if (!pendingAction) {
    return NextResponse.json({ error: "Pending action not found." }, { status: 404 });
  }

  if (pendingAction.approvalStatus !== "approved") {
    return NextResponse.json(
      { error: "Authorization must be approved before execution can continue." },
      { status: 409 }
    );
  }

  if (pendingAction.status !== "resumed" && pendingAction.status !== "executed") {
    return NextResponse.json(
      { error: "Graph must be resumed before the execution layer can start." },
      { status: 409 }
    );
  }

  try {
    const execution = await executePendingActionWorkflow(pendingAction);
    const updatedAction = execution.reused
      ? pendingAction.executionSummary
        ? pendingAction
        : await recordExecutionSuccess(pendingAction, execution.executionSummary, true)
      : await recordExecutionSuccess(pendingAction, execution.executionSummary, false);

    const graphState = await syncGraphCheckpointFromPendingAction(updatedAction);

    return NextResponse.json({
      pendingAction: updatedAction,
      graphState,
      approvalUrl: `/api/auth/start?threadId=${encodeURIComponent(
        updatedAction.threadId
      )}&pendingActionId=${encodeURIComponent(updatedAction.id)}`,
      returnUrl: getPendingActionReturnUrl(updatedAction.threadId, updatedAction.id)
    });
  } catch (executionError) {
    if (executionError instanceof TokenVaultInterrupt) {
      const updatedAction = await recordExecutionInterruption(
        pendingAction,
        executionError.message
      );
      const graphState = await syncGraphCheckpointFromPendingAction(updatedAction);

      return NextResponse.json(
        {
          error: executionError.message,
          pendingAction: updatedAction,
          graphState,
          interruption: buildTokenVaultInterruption(
            executionError,
            updatedAction.threadId,
            updatedAction.id
          ),
          approvalUrl: `/api/auth/start?threadId=${encodeURIComponent(
            updatedAction.threadId
          )}&pendingActionId=${encodeURIComponent(updatedAction.id)}`,
          returnUrl: getPendingActionReturnUrl(updatedAction.threadId, updatedAction.id)
        },
        { status: 409 }
      );
    }

    const message =
      executionError instanceof Error
        ? executionError.message
        : "Unknown error while executing the secure workflow.";

    const updatedAction = await recordExecutionFailure(pendingAction, message);
    const graphState = await syncGraphCheckpointFromPendingAction(updatedAction);

    return NextResponse.json(
      {
        error: message,
        pendingAction: updatedAction,
        graphState
      },
      { status: 500 }
    );
  }
}
