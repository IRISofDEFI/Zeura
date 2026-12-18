/** The Zeura wordmark: the Z's foot sweeps into a swash under the name, ending in a lime dot. */
export function Logo({ className = "h-9" }: { className?: string }) {
  return (
    <svg viewBox="20 40 530 160" className={className} role="img" aria-label="Zeura">
      <text x="40" y="140" fontSize="128" letterSpacing="-2" fill="currentColor" style={{ fontFamily: "var(--font-gloock), Georgia, serif" }}>
        Zeura
      </text>
      <path d="M56 134 C 38 150, 16 172, 42 182 C 170 214, 420 204, 536 112 C 420 190, 170 204, 56 178 C 38 173, 40 156, 56 134 Z" fill="currentColor" />
      <circle cx="538" cy="104" r="7" fill="#CCFF00" />
    </svg>
  );
}

/** The Z on its own, as on the profile picture. */
export function Mark({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg viewBox="240 160 560 660" className={className} aria-hidden>
      <text x="500" y="640" textAnchor="middle" fontSize="560" fill="currentColor" style={{ fontFamily: "var(--font-gloock), Georgia, serif" }}>
        Z
      </text>
      <path d="M343 634 C 300 668, 268 716, 318 738 C 470 790, 640 770, 742 610 C 640 742, 470 752, 352 712 C 318 700, 316 668, 343 634 Z" fill="currentColor" />
      <circle cx="752" cy="596" r="22" fill="#CCFF00" />
    </svg>
  );
}
