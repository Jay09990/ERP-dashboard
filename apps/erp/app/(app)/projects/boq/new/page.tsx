"use client";

import { BoqEditor } from "@/features/boq/components/BoqEditor";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function NewBoq() {
  const project = useSearchParams().get("project") ?? undefined;
  return <BoqEditor projectId={project} />;
}

export default function NewBoqPage() {
  return (
    <Suspense>
      <NewBoq />
    </Suspense>
  );
}
