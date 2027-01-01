import { formatBoqDate, revisionLabel } from "../format";
import type { BoqHeader, BoqRow } from "../types";

/** What both exports are made from. */
export type BoqDocument = {
  boq_no?: string;
  revision_no?: number;
  header: BoqHeader;
  /** With unit names filled in. */
  rows: BoqRow[];
};

/** The lines of the heading, leaving out empty ones. */
export function headingLines(boq: BoqDocument): [string, string][] {
  const { header } = boq;
  const lines: [string, string][] = [
    ["Project", header.project_name.trim()],
    ["Architect", header.architect_name.trim()],
    ["Document", header.document_title.trim()],
    ["BOQ No", boq.boq_no ?? ""],
    ["Revision", revisionLabel(boq.revision_no)],
    ["Date", formatBoqDate(header.boq_date)],
  ];
  return lines.filter(([, value]) => value !== "");
}

export const COLUMN_TITLES = [
  "Item No",
  "Item of Work",
  "Quantity",
  "Unit",
  "Supply Rate",
  "ITC Rate",
  "Total Supply Amount",
  "Total ITC Amount",
  "Total Amount",
];

export function exportFileName(boq: BoqDocument): string {
  const name = [
    boq.boq_no || "BOQ",
    revisionLabel(boq.revision_no),
    boq.header.document_title,
  ]
    .join(" ")
    .replace(/[\\/:*?"<>|#\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return name.slice(0, 120);
}

export function saveFile(data: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
