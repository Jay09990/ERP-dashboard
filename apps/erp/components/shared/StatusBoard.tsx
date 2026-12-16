"use client";

import { Button, statusLabel } from "@altrex/ui";
import { GripVertical } from "lucide-react";
import { type ReactNode, useId, useMemo, useState } from "react";

import { Select } from "@/components/shared/Select";

export type BoardColumn = {
  /** Status value this column represents. */
  id: string;
  label?: string;
  /**
   * Off the main flow (on hold, closed, cancelled…). Shown in a separate strip
   * under the board, collapsed to its header while empty.
   */
  compact?: boolean;
};

type PendingMove<T> = { item: T; to: string };

export type StatusBoardProps<T> = {
  columns: BoardColumn[];
  items: T[];
  getId: (item: T) => string;
  getStatus: (item: T) => string;
  getTitle: (item: T) => string;
  /** Allowed transitions per current status, mirroring the backend rules. */
  transitions: Record<string, string[]>;
  renderCard: (item: T) => ReactNode;
  /** Totals or counts shown under each column title. */
  renderColumnSummary?: (items: T[], column: BoardColumn) => ReactNode;
  /** Statuses that ask for confirmation before the move is sent. */
  confirmStatuses?: string[];
  /** Extra input shown in the confirmation (e.g. a lost reason). */
  renderConfirmFields?: (
    to: string,
    value: string,
    setValue: (v: string) => void,
  ) => ReactNode;
  /** Performs the move. Rejecting rolls the card back. */
  onMove: (item: T, to: string, extra: string) => Promise<unknown>;
  emptyLabel?: string;
  /** Heading for the strip of off-flow (compact) columns. */
  sideLabel?: string;
};

/**
 * Drag-and-drop status board. While a card is dragged, only the columns the
 * backend allows light up; others fade and refuse the drop. Every card also has
 * a "Move to…" menu so keyboard and touch users can do the same thing.
 */
export function StatusBoard<T>({
  columns,
  items,
  getId,
  getStatus,
  getTitle,
  transitions,
  renderCard,
  renderColumnSummary,
  confirmStatuses = [],
  renderConfirmFields,
  onMove,
  emptyLabel = "Nothing here",
  sideLabel = "Off the main flow",
}: StatusBoardProps<T>) {
  const liveId = useId();
  const [dragging, setDragging] = useState<T | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);
  // Optimistic status per item id while a move is in flight.
  const [optimistic, setOptimistic] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<PendingMove<T> | null>(null);
  const [extra, setExtra] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState<string | null>(null);

  const statusOf = (item: T) => optimistic[getId(item)] ?? getStatus(item);

  const grouped = useMemo(() => {
    const map = new Map<string, T[]>(columns.map((c) => [c.id, []]));
    for (const item of items) {
      const status = optimistic[getId(item)] ?? getStatus(item);
      if (!map.has(status)) map.set(status, []);
      map.get(status)?.push(item);
    }
    return map;
  }, [columns, items, optimistic, getId, getStatus]);

  const allowedFrom = (item: T | null) =>
    item ? (transitions[statusOf(item)] ?? []) : [];

  const runMove = async (item: T, to: string, extraValue: string) => {
    const id = getId(item);
    const title = getTitle(item);
    setError(null);
    setOptimistic((prev) => ({ ...prev, [id]: to }));
    setAnnouncement(`Moving ${title} to ${statusLabel(to)}…`);
    try {
      await onMove(item, to, extraValue);
      setAnnouncement(`${title} moved to ${statusLabel(to)}.`);
    } catch (err) {
      setError(
        `Could not move ${title} to ${statusLabel(to)}: ${
          (err as { message?: string })?.message ?? "the server refused it"
        }`,
      );
      setAnnouncement(`Move failed. ${title} stays where it was.`);
    } finally {
      // Server data (refetched by the mutation) is the source of truth again.
      setOptimistic((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const requestMove = (item: T, to: string) => {
    if (statusOf(item) === to) return;
    if (!allowedFrom(item).includes(to)) {
      setError(
        `${getTitle(item)} can't go from ${statusLabel(statusOf(item))} to ${statusLabel(to)}.`,
      );
      return;
    }
    if (
      confirmStatuses.includes(to) ||
      renderConfirmFields?.(to, "", () => {})
    ) {
      setExtra("");
      setPending({ item, to });
      return;
    }
    void runMove(item, to, "");
  };

  const allowedNow = allowedFrom(dragging);

  // When a filter leaves only off-flow columns, show them as the main board.
  const flowColumns = columns.filter((c) => !c.compact);
  const mainColumns = flowColumns.length > 0 ? flowColumns : columns;
  const sideColumns =
    flowColumns.length > 0 ? columns.filter((c) => c.compact) : [];

  const renderColumn = (column: BoardColumn) => {
    const columnItems = grouped.get(column.id) ?? [];
    const isAllowed = dragging != null && allowedNow.includes(column.id);
    const isSource = dragging != null && statusOf(dragging) === column.id;
    const isBlocked = dragging != null && !isAllowed && !isSource;
    return (
      <section
        key={column.id}
        aria-label={`${column.label ?? statusLabel(column.id)}, ${columnItems.length} items`}
        className={[
          "status-col",
          `status-col-${column.id}`,
          isAllowed ? "is-allowed" : "",
          isBlocked ? "is-blocked" : "",
          overColumn === column.id && isAllowed ? "is-over" : "",
          column.compact && columnItems.length === 0 && !isAllowed
            ? "is-compact"
            : "",
        ].join(" ")}
        onDragOver={(e) => {
          if (!isAllowed) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (overColumn !== column.id) setOverColumn(column.id);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setOverColumn(null);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOverColumn(null);
          if (dragging && isAllowed) requestMove(dragging, column.id);
          setDragging(null);
        }}
      >
        <header className="status-col-head">
          <span className={`status-col-dot tone-${column.id}`} />
          <h3>{column.label ?? statusLabel(column.id)}</h3>
          <span className="status-col-count">{columnItems.length}</span>
          {renderColumnSummary && (
            <div className="status-col-summary">
              {renderColumnSummary(columnItems, column)}
            </div>
          )}
        </header>

        <div className="status-col-body">
          {columnItems.map((item) => {
            const id = getId(item);
            const allowed = allowedFrom(item);
            const isMoving = id in optimistic;
            return (
              <article
                key={id}
                className={`status-card ${isMoving ? "is-moving" : ""} ${
                  dragging && getId(dragging) === id ? "is-dragging" : ""
                }`}
                draggable={allowed.length > 0 && !isMoving}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", id);
                  setDragging(item);
                  setError(null);
                }}
                onDragEnd={() => {
                  setDragging(null);
                  setOverColumn(null);
                }}
              >
                {allowed.length > 0 && (
                  <GripVertical
                    className="status-card-grip"
                    size={14}
                    aria-hidden="true"
                  />
                )}
                {renderCard(item)}
                {allowed.length > 0 && (
                  <label className="status-card-move">
                    <span className="sr-only">Move {getTitle(item)} to</span>
                    <Select
                      value=""
                      disabled={isMoving}
                      onChange={(e) => {
                        if (e.target.value) {
                          requestMove(item, e.target.value);
                        }
                      }}
                    >
                      <option value="">Move to…</option>
                      {allowed.map((to) => (
                        <option key={to} value={to}>
                          {statusLabel(to)}
                        </option>
                      ))}
                    </Select>
                  </label>
                )}
              </article>
            );
          })}
          {columnItems.length === 0 && (
            <p className="status-col-empty">
              {isAllowed ? "Drop here" : emptyLabel}
            </p>
          )}
        </div>
      </section>
    );
  };

  return (
    <div className="status-board-wrap">
      <p id={liveId} className="sr-only" aria-live="polite">
        {announcement}
      </p>
      {error && (
        <div className="status-board-error" role="alert">
          {error}
          <button type="button" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="status-board" aria-describedby={liveId}>
        {mainColumns.map(renderColumn)}
      </div>

      {sideColumns.length > 0 && (
        <section className="status-board-side" aria-label={sideLabel}>
          <h3 className="status-board-side-title">{sideLabel}</h3>
          <div className="status-board-side-cols">
            {sideColumns.map(renderColumn)}
          </div>
        </section>
      )}

      {pending && (
        <div className="altrex-dialog-backdrop altrex-dialog-center">
          <div
            className="altrex-dialog altrex-dialog-sm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`${liveId}-confirm`}
          >
            <div className="altrex-dialog-header">
              <h2 id={`${liveId}-confirm`}>
                Move {getTitle(pending.item)} to {statusLabel(pending.to)}?
              </h2>
            </div>
            <div className="altrex-dialog-body">
              {renderConfirmFields?.(pending.to, extra, setExtra) ?? (
                <p style={{ margin: 0, color: "var(--altrex-muted)" }}>
                  This changes its status from{" "}
                  {statusLabel(statusOf(pending.item))} to{" "}
                  {statusLabel(pending.to)}.
                </p>
              )}
            </div>
            <div className="altrex-dialog-footer">
              <Button variant="outline" onClick={() => setPending(null)}>
                Keep as is
              </Button>
              <Button
                onClick={() => {
                  const { item, to } = pending;
                  setPending(null);
                  void runMove(item, to, extra);
                }}
              >
                Move to {statusLabel(pending.to)}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
