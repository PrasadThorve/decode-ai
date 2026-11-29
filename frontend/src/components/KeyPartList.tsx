import type { KeyPart } from '../type'

interface KeyPartListProps {
  parts: KeyPart[]
  pinnedId: string | null
  onHover: (id: string | null) => void
  onTogglePin: (part: KeyPart) => void
}

/** The "Key parts" column: one button per part. Hover or focus to preview, click to pin. */
export function KeyPartList({ parts, pinnedId, onHover, onTogglePin }: KeyPartListProps) {
  return (
    <aside className="key-parts" aria-label="Key parts">
      <h3 className="key-parts-title">Key parts</h3>
      <ul>
        {parts.map((part) => (
          <li key={part.id}>
            <button
              type="button"
              className={`key-part kind-${part.kind}`}
              aria-pressed={part.id === pinnedId}
              onMouseEnter={() => onHover(part.id)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(part.id)}
              onBlur={() => onHover(null)}
              onClick={() => onTogglePin(part)}
            >
              <span className="key-part-head">
                <span className="key-part-dot" aria-hidden="true" />
                <span className="key-part-label">{partLabel(part)}</span>
                <span className="key-part-lines">{lineRange(part)}</span>
              </span>
              {part.note && <span className="key-part-note">{part.note}</span>}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}

/** "Function fib", "Loop · .map()", "Loop · nested ×2", "Branch", "Error handling". */
function partLabel(part: KeyPart): string {
  switch (part.kind) {
    case 'function':
      return part.name ? `Function ${part.name}` : 'Anonymous function'
    case 'class':
      return part.name ? `Class ${part.name}` : 'Class'
    case 'loop': {
      const nested = part.loop_depth && part.loop_depth > 1 ? `nested ×${part.loop_depth}` : null
      return ['Loop', part.name, nested].filter(Boolean).join(' · ')
    }
    case 'branch':
      return 'Branch'
    case 'try':
      return 'Error handling'
  }
}

function lineRange(part: KeyPart): string {
  return part.start_line === part.end_line ? `L${part.start_line}` : `L${part.start_line}–${part.end_line}`
}
