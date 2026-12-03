/**
 * The Altrex wordmark: navy for light mode, white for dark mode. Both
 * images are rendered and CSS shows the one matching [data-theme], so the
 * logo never flashes the wrong colour while the theme loads.
 */
export function BrandLogo({
  compact = false,
  className = "",
}: {
  /** Collapsed sidebar: show only the orange X. */
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`altrex-logo${compact ? " altrex-logo-compact" : ""} ${className}`}
      role="img"
      aria-label="Altrex"
    >
      {/* biome-ignore lint/performance/noImgElement: tiny static logo */}
      <img
        className="altrex-logo-light"
        src="/brand/altrex-logo-light.webp"
        alt=""
        width={128}
        height={23}
      />
      {/* biome-ignore lint/performance/noImgElement: tiny static logo */}
      <img
        className="altrex-logo-dark"
        src="/brand/altrex-logo-dark.webp"
        alt=""
        width={128}
        height={23}
      />
    </span>
  );
}
