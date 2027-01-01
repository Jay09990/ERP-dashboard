"use client";

import { BoqPage } from "@/features/boq/components/BoqPage";
import { useParams } from "next/navigation";

export default function BoqDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <BoqPage key={id} id={id} />;
}
