export function Logo({ light = false }: { light?: boolean }) {
  const color = light ? "#ffffff" : "#0B3A5B";
  return (
    <span className="inline-flex items-center gap-2 font-extrabold tracking-tight" style={{ color }}>
      <svg width="28" height="28" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M18 6h12v5h-12z" fill={color} />
        <rect x="10" y="9" width="28" height="32" rx="5" fill="none" stroke={color} strokeWidth="3" />
        <path d="M18 17v16" stroke={color} strokeWidth="2" />
        <circle cx="18" cy="17" r="3" fill={color} />
        <path d="M18 22.5l2.7 2.7-2.7 2.7-2.7-2.7z" fill={color} />
        <circle cx="18" cy="33" r="3" fill={color} />
        <path d="M25 17h9M25 25h9M25 33h6" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span>
        Ficha<span className="font-medium">Vehicular</span>
      </span>
    </span>
  );
}
