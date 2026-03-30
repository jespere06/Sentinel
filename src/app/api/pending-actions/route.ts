import { syncGraphCheckpointFromPendingAction } from "@/graph/graph";
import { NextRequest, NextResponse } from "next/server";

import { getPendingActionReturnUrl } from "@/server/env";
import { buildPendingAction } from "@/server/incident-parser";
import { getPendingAction, savePendingAction } from "@/server/pending-actions";
import { getVaultProvider } from "@/server/runtime-vault";

export async function GET(request: NextRequest) {
  const threadId = request.nextUrl.searchParams.get("threadId");
  const pendingActionId = request.nextUrl.searchParams.get("pendingActionId");

  if (!threadId || !pendingActionId) {
    return NextResponse.json(
      { error: "threadId and pendingActionId are required." },
      { status: 400 }
    );
  }

  const pendingAction = await getPendingAction(threadId, pendingActionId);

  if (!pendingAction) {
    return NextResponse.json({ error: "Pending action not found." }, { status: 404 });
  }

  const graphState = await syncGraphCheckpointFromPendingAction(pendingAction);
  const approvalUrl = `/api/auth/start?threadId=${encodeURIComponent(
    pendingAction.threadId
  )}&pendingActionId=${encodeURIComponent(pendingAction.id)}`;

  return NextResponse.json({
    pendingAction,
    graphState,
    approvalUrl,
    returnUrl: getPendingActionReturnUrl(pendingAction.threadId, pendingAction.id)
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    incident?: string;
    sourceUrl?: string;
  };

  if (!body.incident?.trim()) {
    return NextResponse.json(
      { error: "Incident text is required to create a pending action." },
      { status: 400 }
    );
  }

  const provider = getVaultProvider();
  const pendingAction = buildPendingAction(
    {
      incident: body.incident,
      sourceUrl: body.sourceUrl?.trim() || undefined
    },
    provider.name
  );

  await savePendingAction(pendingAction);
  const graphState = await syncGraphCheckpointFromPendingAction(pendingAction);

  const approvalUrl = `/api/auth/start?threadId=${encodeURIComponent(
    pendingAction.threadId
  )}&pendingActionId=${encodeURIComponent(pendingAction.id)}`;

  return NextResponse.json({
    pendingAction,
    graphState,
    approvalUrl,
    returnUrl: getPendingActionReturnUrl(pendingAction.threadId, pendingAction.id)
  });
}
