"use client";

import { Button } from "@altrex/ui";
import { useState } from "react";

import { apiErrorText } from "@/lib/api/error-message";
import { useBoqAccess } from "../access";
import { useBoq } from "../api";
import { BoqEditor } from "./BoqEditor";
import { BoqPageHeader } from "./BoqPageHeader";
import { BoqView } from "./BoqView";

/** One saved BOQ: the editor, or a read-only view of it. */
export function BoqPage({ id }: { id: string }) {
  const query = useBoq(id);
  const { canUpdate } = useBoqAccess();
  const [reloads, setReloads] = useState(0);

  // Wait for a fresh copy, so nobody edits what was cached earlier.
  if (query.data && query.isFetchedAfterMount) {
    return query.data.is_latest && canUpdate ? (
      <BoqEditor
        key={`${id}:${reloads}`}
        boq={query.data}
        onReload={async () => {
          await query.refetch();
          setReloads((n) => n + 1);
        }}
      />
    ) : (
      <BoqView boq={query.data} />
    );
  }
  if (query.error) {
    return (
      <div>
        <BoqPageHeader />
        <div role="alert" className="altrex-table-state-error">
          {apiErrorText(query.error, "Could not open this BOQ.")}{" "}
          <Button variant="outline" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }
  return <div className="altrex-table-state">Loading BOQ...</div>;
}
