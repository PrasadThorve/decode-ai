import type { Complexity } from '../type'

/** "Time O(n²) · Space O(1)" with the reason underneath, or "Not detectable" and why. */
export function ComplexityBar({ complexity }: { complexity: Complexity }) {
  const { detectable, time, space, reason } = complexity

  return (
    <div className="complexity">
      <span className="label">Complexity</span>
      <div className="complexity-pills">
        {detectable && time && space ? (
          <>
            <span className="complexity-pill">
              Time <code>{time}</code>
            </span>
            <span className="complexity-pill">
              Space <code>{space}</code>
            </span>
          </>
        ) : (
          <span className="complexity-pill muted">Not detectable</span>
        )}
      </div>
      {reason && <p className="complexity-reason">{reason}</p>}
    </div>
  )
}
