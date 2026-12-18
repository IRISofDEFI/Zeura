const SWASH = "M56 134 C 38 150, 16 172, 42 182 C 170 214, 420 204, 536 112 C 420 190, 170 204, 56 178 C 38 173, 40 156, 56 134 Z";

/** The Zeura wordmark: the Z's foot sweeps into a swash under the name, ending in a lime dot. */
export function Logo({ className = "h-9" }: { className?: string }) {
  return (
    <svg viewBox="20 40 530 160" className={className} role="img" aria-label="Zeura">
      <text x="40" y="140" fontSize="128" letterSpacing="-2" fill="currentColor" style={{ fontFamily: "var(--font-gloock), Georgia, serif" }}>
        Zeura
      </text>
      <path d={SWASH} fill="currentColor" />
      <circle cx="538" cy="104" r="7" fill="#CCFF00" />
    </svg>
  );
}

/** The large wordmark on the home page: lit from the right, with a pulse around the dot. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox="20 30 560 190" className={className} role="img" aria-label="Zeura" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="wordmark-ink" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".55" stopColor="#eef3dc" />
          <stop offset="1" stopColor="#dbe8a6" />
        </linearGradient>
      </defs>
      <text x="40" y="140" fontSize="128" letterSpacing="-2" fill="url(#wordmark-ink)" style={{ fontFamily: "var(--font-gloock), Georgia, serif" }}>
        Zeura
      </text>
      <path d={SWASH} fill="url(#wordmark-ink)" />
      <circle className="halo" cx="538" cy="104" r="15" fill="none" stroke="#f2f2f2" strokeWidth="3" />
      <circle cx="538" cy="104" r="7" fill="#CCFF00" />
    </svg>
  );
}
