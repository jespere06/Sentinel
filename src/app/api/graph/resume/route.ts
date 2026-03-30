import { NextRequest, NextResponse } from "next/server";

import { getGraphCheckpoint } from "@/server/graph-checkpoints";
import { resumeApprovedGraph } from "@/graph/graph";
import { getPendingActionReturnUrl } from "@/server/env";
import { getPendingAction, recordGraphResume } from "@/server/pending-actions";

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
      { error: "Authorization must be approved before the graph can resume." },
      { status: 409 }
    );
  }

  if (pendingAction.status === "resumed") {
    const existingCheckpoint = await getGraphCheckpoint(body.threadId, body.pendingActionId);

    if (!existingCheckpoint) {
      return NextResponse.json(
        { error: "Graph checkpoint is missing for an already resumed action." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      pendingAction,
      graphState: existingCheckpoint,
      approvalUrl: `/api/auth/start?threadId=${encodeURIComponent(
        pendingAction.threadId
      )}&pendingActionId=${encodeURIComponent(pendingAction.id)}`,
      returnUrl: getPendingActionReturnUrl(pendingAction.threadId, pendingAction.id)
    });
  }

  const graphState = await resumeApprovedGraph(pendingAction);
  const updatedAction = await recordGraphResume(pendingAction);

  return NextResponse.json({
    pendingAction: updatedAction,
    graphState,
    approvalUrl: `/api/auth/start?threadId=${encodeURIComponent(
      updatedAction.threadId
    )}&pendingActionId=${encodeURIComponent(updatedAction.id)}`,
    returnUrl: getPendingActionReturnUrl(updatedAction.threadId, updatedAction.id)
  });
}
