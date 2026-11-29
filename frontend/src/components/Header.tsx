/** The white top bar with the Decode brand. */
export function Header() {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          D
        </span>
        <span className="brand-name">Decode AI</span>
      </div>
      <span className="topbar-note">Python · JavaScript</span>
    </header>
  )
}