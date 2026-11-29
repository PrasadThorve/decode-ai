/** A small credit line at the bottom of the page. */
export function Footer() {
  return (
    <footer className="footer">
      Built with <span className="footer-heart" role="img" aria-label="love">
        ♥
      </span> by Prasad Thorve <span aria-hidden="true">·</span>{' '}
      <a href="https://prasadthorve.com" target="_blank" rel="noopener noreferrer">
        Portfolio
      </a>{' '}
      <span aria-hidden="true">·</span>{' '}
      <a href="https://github.com/PrasadThorve/decode-ai" target="_blank" rel="noopener noreferrer">
        Source on GitHub
      </a>
    </footer>
  )
}
