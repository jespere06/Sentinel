import type { SentinelGraphState } from "@/graph/state";

type GraphCardProps = {
  graphState: SentinelGraphState;
  isResuming: boolean;
  onResume: () => void;
};

export function GraphCard({ graphState, isResuming, onResume }: GraphCardProps) {
  const canResume = graphState.executionStatus === "ready_to_resume";

  return (
    <article className="graph-card">
      <div className="pill-row">
        <span className="pill">Node: {graphState.currentNode}</span>
        <span className="pill">Graph: {graphState.executionStatus}</span>
      </div>
      <div className="stage-panel">
        <span className="stage-number">Stage 2</span>
        <div>
          <h4>Rehydrate the same thread</h4>
          <p>The callback is complete. Now we restore the checkpoint so the secure write path can unlock.</p>
        </div>
      </div>
      <h3>Resume scaffold</h3>
      <p>
        This checkpoint tracks the auth gate and the next execution stage after
        the callback. It is the current bridge into the `M2` graph work.
      </p>
      {canResume ? (
        <p className="status-banner status-success">
          Step 1 of 2: resume the graph checkpoint so the secure workflow can unlock.
        </p>
      ) : null}
      <div className="button-row">
        {canResume ? (
          <button
            className="primary-button"
            type="button"
            disabled={isResuming}
            onClick={onResume}
          >
            {isResuming ? "Resuming graph..." : "Step 1: Resume graph"}
          </button>
        ) : null}
        {graphState.executionStatus === "completed" ? (
          <span className="pill">Execution checkpoint complete</span>
        ) : null}
      </div>
      <ul className="timeline-list">
        {graphState.messages.slice(-3).map((message) => (
          <li key={message.id}>
            <span className="timeline-label">{message.content}</span>
            <span className="timeline-meta">
              {message.role} • {new Date(message.createdAt).toLocaleString()}
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}
