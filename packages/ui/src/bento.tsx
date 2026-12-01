import type { ReactNode } from "react";

export type BentoSize = "sm" | "wide" | "tall" | "lg" | "full";

/**
 * Bento layout: a 4-column grid (2 on tablets, 1 on phones). Tiles span
 * 1×1 (`sm`), 2×1 (`wide`), 1×2 (`tall`), 2×2 (`lg`) or the whole row (`full`).
 */
export function BentoGrid({
  children,
  label,
  className = "",
}: {
  children: ReactNode;
  /** Accessible name for the group of tiles. */
  label?: string;
  className?: string;
}) {
  return (
    <section className={`altrex-bento ${className}`} aria-label={label}>
      {children}
    </section>
  );
}

export function BentoTile({
  title,
  detail,
  action,
  size = "sm",
  className = "",
  children,
}: {
  title?: ReactNode;
  detail?: ReactNode;
  /** Link or button shown at the top right of the tile. */
  action?: ReactNode;
  size?: BentoSize;
  className?: string;
  children: ReactNode;
}) {
  return (
    <article className={`altrex-bento-tile altrex-bento-${size} ${className}`}>
      {(title || action) && (
        <header className="altrex-bento-head">
          <div>
            {title && <h3>{title}</h3>}
            {detail && <p>{detail}</p>}
          </div>
          {action}
        </header>
      )}
      <div className="altrex-bento-body">{children}</div>
    </article>
  );
}
