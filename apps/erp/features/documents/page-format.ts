/**
 * Paper format for printed documents: A4 portrait, A4 landscape or A5
 * (landscape).
 * The choice made in the preview is remembered in this browser and used by
 * every PDF / Print button, so what is downloaded matches what was shown.
 */
import { useSyncExternalStore } from "react";

export type PageFormat = "a4-portrait" | "a4-landscape" | "a5";

export type PageFormatSpec = {
  id: PageFormat;
  label: string;
  /** CSS @page size. */
  pageSize: string;
  /** Paper width and height in mm, as laid on the desk. */
  pageMm: [number, number];
  /** Printable width in mm (page width less the 5 mm side margins). */
  contentWidthMm: number;
  /** Page width / height, for the preview's paper shape. */
  aspect: string;
  /** Base font size of the sheet when printed, in px. */
  printFontPx: number;
  /** Widest the preview paper gets, in rem. */
  previewMaxRem: number;
};

export const PAGE_FORMATS: PageFormatSpec[] = [
  {
    id: "a4-portrait",
    label: "A4 Portrait",
    pageSize: "A4 portrait",
    pageMm: [210, 297],
    contentWidthMm: 200,
    aspect: "210 / 297",
    printFontPx: 11,
    previewMaxRem: 52,
  },
  {
    id: "a4-landscape",
    label: "A4 Landscape",
    pageSize: "A4 landscape",
    pageMm: [297, 210],
    contentWidthMm: 287,
    aspect: "297 / 210",
    printFontPx: 11,
    previewMaxRem: 72,
  },
  {
    // A5 is printed landscape (210 x 148 mm), like the client reference:
    // the A4 landscape layout on half an A4 sheet.
    id: "a5",
    label: "A5",
    pageSize: "A5 landscape",
    pageMm: [210, 148],
    contentWidthMm: 200,
    aspect: "210 / 148",
    printFontPx: 8,
    previewMaxRem: 56,
  },
];

export const DEFAULT_PAGE_FORMAT: PageFormat = "a4-portrait";

export function pageFormatSpec(format: PageFormat): PageFormatSpec {
  return PAGE_FORMATS.find((f) => f.id === format) ?? PAGE_FORMATS[0];
}

/**
 * How many base-font "em"s fit across the printed sheet: the preview sizes
 * its font as (paper width / this), so it wraps the same way as the print.
 */
export function pageEmsAcross(format: PageFormat): number {
  const spec = pageFormatSpec(format);
  const pxAcross = (spec.contentWidthMm / 25.4) * 96;
  return Math.round((pxAcross / spec.printFontPx) * 10) / 10;
}

const STORAGE_KEY = "altrex.documents.pageFormat";
const CHANGE_EVENT = "altrex-page-format";

const isFormat = (v: unknown): v is PageFormat =>
  PAGE_FORMATS.some((f) => f.id === v);

export function getPageFormat(): PageFormat {
  if (typeof window === "undefined") return DEFAULT_PAGE_FORMAT;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isFormat(saved) ? saved : DEFAULT_PAGE_FORMAT;
  } catch {
    return DEFAULT_PAGE_FORMAT;
  }
}

export function setPageFormat(format: PageFormat) {
  try {
    window.localStorage.setItem(STORAGE_KEY, format);
  } catch {
    // Storage unavailable: the choice still applies until the page reloads.
  }
  memory = format;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

let memory: PageFormat | null = null;
const read = () => memory ?? getPageFormat();

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      memory = null;
      onChange();
    }
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The current format, updating when it is changed anywhere. */
export function usePageFormat(): [PageFormat, (f: PageFormat) => void] {
  const format = useSyncExternalStore(
    subscribe,
    read,
    () => DEFAULT_PAGE_FORMAT,
  );
  return [format, setPageFormat];
}
