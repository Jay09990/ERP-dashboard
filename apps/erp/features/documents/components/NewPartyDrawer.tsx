"use client";

import { useCreateCustomer } from "@/features/parties/customers/api";
import {
  PartyFormDrawer,
  type PartyFormValues,
  type PartyType,
} from "@/features/parties/shared";
import { useCreateVendor } from "@/features/parties/vendors/api";
import { apiErrorText } from "@/lib/api/error-message";
import { toast } from "@altrex/ui";
import { useState } from "react";

/**
 * The customer / vendor form opened on top of a document. The document stays
 * mounted underneath, so everything typed in it is kept.
 */
export function NewPartyDrawer({
  partyType,
  onClose,
  onCreated,
}: {
  partyType: PartyType;
  onClose: () => void;
  /** Runs before the form closes, so the document can load the new party. */
  onCreated: (response: unknown, name: string) => Promise<void>;
}) {
  const { mutateAsync: createCustomer } = useCreateCustomer();
  const { mutateAsync: createVendor } = useCreateVendor();
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (values: PartyFormValues) => {
    if (saving) return;
    setSaving(true);
    try {
      const response = await (partyType === "customer"
        ? createCustomer(values)
        : createVendor(values));
      await onCreated(response, values.party_name);
      onClose();
    } catch (error) {
      // The form stays open with what was typed.
      toast.error(
        `Could not add the ${partyType}: ${apiErrorText(error, "please try again.")}`,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    // A click on the document's backdrop asks to close the document; clicks
    // in this form must not get that far.
    <div onClick={(event) => event.stopPropagation()}>
      <PartyFormDrawer
        partyType={partyType}
        isOpen
        onClose={onClose}
        onSubmit={handleSubmit}
        isSubmitting={saving}
      />
    </div>
  );
}
