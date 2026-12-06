export function PaperPuffBrandMark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 56" aria-hidden="true">
      <path
        d="M8 2h22l11 11v35a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6Z"
        fill="#fffdf9"
        stroke="#101f4f"
        strokeWidth="3"
      />
      <path
        d="M30 3v10h10"
        fill="#d9ff43"
        stroke="#101f4f"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="22" r="2.5" fill="#101f4f" />
      <circle cx="28" cy="22" r="2.5" fill="#101f4f" />
      <path
        d="M17 29q5 6 10 0M11 37h21M11 43h13"
        fill="none"
        stroke="#101f4f"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PaperPuffMiniMark() {
  return (
    <svg viewBox="0 0 24 28" aria-hidden="true">
      <path
        d="M4 1h11l6 6v17a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z"
        fill="#fff"
        stroke="#101f4f"
        strokeWidth="2"
      />
      <path d="M15 1v6h6" fill="#d9ff43" stroke="#101f4f" strokeWidth="2" />
      <circle cx="8" cy="12" r="1" fill="#101f4f" />
      <circle cx="14" cy="12" r="1" fill="#101f4f" />
      <path
        d="M8 16q3 3 6 0M6 21h10"
        fill="none"
        stroke="#101f4f"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PaperPuffMascot() {
  return (
    <svg
      className="mascot"
      viewBox="0 0 190 210"
      role="img"
      aria-label="PaperPuff, a friendly CV character"
    >
      <path
        d="M45 15h79l25 25v116a16 16 0 0 1-16 16H45a16 16 0 0 1-16-16V31a16 16 0 0 1 16-16Z"
        fill="#fffdf9"
        stroke="#101f4f"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <path
        d="M124 17v24h24"
        fill="#d9ff43"
        stroke="#101f4f"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <ellipse cx="70" cy="65" rx="8" ry="11" fill="#101f4f" />
      <ellipse cx="111" cy="65" rx="8" ry="11" fill="#101f4f" />
      <circle cx="72" cy="62" r="2.5" fill="white" />
      <circle cx="113" cy="62" r="2.5" fill="white" />
      <path
        d="M77 84q14 15 28 0M51 108h68M51 121h49m-37 25 16 15 33-37"
        fill="none"
        stroke="#101f4f"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m63 146 16 15 33-37"
        fill="none"
        stroke="#1658ee"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M33 87 18 80M35 105 18 108M150 91l16-9M149 109l17 4M56 172q-7 18-21 17M128 172q3 17 20 17"
        fill="none"
        stroke="#f30b82"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
