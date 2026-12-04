export default function Avatar({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#d6f5e3" />
      <circle cx="32" cy="26" r="14" fill="#fcd5b5" />
      {/* glasses */}
      <circle cx="26" cy="25" r="5" fill="none" stroke="#16a34a" strokeWidth="2" />
      <circle cx="38" cy="25" r="5" fill="none" stroke="#16a34a" strokeWidth="2" />
      <line x1="31" y1="25" x2="33" y2="25" stroke="#16a34a" strokeWidth="2" />
      {/* smile */}
      <path d="M27 32 q5 4 10 0" fill="none" stroke="#8a5a3b" strokeWidth="2" strokeLinecap="round" />
      {/* salt-and-pepper hair */}
      <path d="M18 24 q3 -12 14 -12 q11 0 14 12 q-4 -6 -14 -6 q-10 0 -14 6" fill="#9ca3af" />
      {/* collar */}
      <path d="M16 56 q16 -14 32 0 l0 4 -32 0 z" fill="#16a34a" />
    </svg>
  );
}
