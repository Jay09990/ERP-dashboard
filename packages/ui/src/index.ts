// shadcn/ui primitives
export * from "./components/ui/button";
export * from "./components/ui/input";
export * from "./components/ui/label";
export * from "./components/ui/card";
export * from "./components/ui/table";
export * from "./components/ui/badge";
export * from "./components/ui/progress";
export * from "./components/ui/separator";
export * from "./components/ui/dialog";
export * from "./components/ui/alert-dialog";
export * from "./components/ui/sheet";
export * from "./components/ui/checkbox";
export * from "./components/ui/tooltip";
export * from "./components/ui/tabs";
export * from "./components/ui/switch";
export * from "./components/ui/dropdown-menu";
export * from "./components/ui/popover";
export * from "./components/ui/textarea";
export * from "./components/ui/sonner";
export { ConfirmHost, confirmDialog } from "./confirm";
export type { ConfirmOptions } from "./confirm";

// Hand-rolled composite components (DataTable, StatusPill, FilterBar, StatCard)
// These wrap the raw HTML/CSS layer and remain the public API so call sites don't change.
export {
  AuthCard,
  StatusPill,
  statusLabel,
  statusTone,
  statusRowClass,
  FilterBar,
  StatCard,
} from "./components";
export type { StatusTone } from "./components";
export {
  DataTable,
  SortableTh,
  compareSortValues,
  sortRows,
  useTableSort,
} from "./data-table";
export type { SortDirection, SortState } from "./data-table";
export { LoadingState, TableSkeleton } from "./components/loading";
export { BentoGrid, BentoTile } from "./bento";
export type { BentoSize } from "./bento";

// cn utility (re-exported so consumers can use it without a separate import)
export { cn } from "./lib/utils";
