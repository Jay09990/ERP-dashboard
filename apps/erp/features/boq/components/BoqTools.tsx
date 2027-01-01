"use client";

import { Button, toast } from "@altrex/ui";
import { FileDown, FileSpreadsheet, Info } from "lucide-react";
import { useState } from "react";

import { apiErrorText } from "@/lib/api/error-message";
import { boqsInBrowser } from "../api";
import type { BoqDocument } from "../export/boq-document";

/** Downloads a BOQ; `load` gives the BOQ when a button is pressed. */
export function useBoqExport(load: () => Promise<BoqDocument>) {
  const [busy, setBusy] = useState<"xlsx" | "pdf" | null>(null);
  const run = async (kind: "xlsx" | "pdf") => {
    setBusy(kind);
    try {
      const boq = await load();
      if (kind === "xlsx")
        await (await import("../export/boq-xlsx")).downloadBoqXlsx(boq);
      else await (await import("../export/boq-pdf")).downloadBoqPdf(boq);
    } catch (error) {
      toast.error(apiErrorText(error, "Could not export the BOQ."));
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}

export function ExportButtons({
  load,
}: {
  load: () => Promise<BoqDocument>;
}) {
  const { busy, run } = useBoqExport(load);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={busy !== null}
        onClick={() => run("xlsx")}
      >
        <FileSpreadsheet size={15} />
        {busy === "xlsx" ? "Exporting…" : "Excel"}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={busy !== null}
        onClick={() => run("pdf")}
      >
        <FileDown size={15} /> {busy === "pdf" ? "Exporting…" : "PDF"}
      </Button>
    </>
  );
}

/** Says so when BOQs are not on the server yet. */
export function BrowserOnlyNotice() {
  if (!boqsInBrowser) return null;
  return (
    <div className="boq-banner" role="note">
      <span>
        <Info
          size={15}
          aria-hidden
          style={{ display: "inline", verticalAlign: "-2px", marginRight: 6 }}
        />
        Test version: BOQs are saved in this browser only. Other people and
        other devices won't see them.
      </span>
    </div>
  );
}
