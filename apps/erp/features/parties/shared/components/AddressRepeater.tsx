"use client";

import { LocationCascadeSelect } from "@/components/shared/LocationCascadeSelect";
import { FORM_GAP, fluidColumns } from "@/lib/ui/fluid-grid";
import { MapPin, Plus, Trash2 } from "lucide-react";
import React, { type ReactNode, useCallback } from "react";
import {
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
  type UseFormWatch,
  useFieldArray,
  useWatch,
} from "react-hook-form";
import { blankAddress } from "../addresses";
import type { PartyFormValues } from "../schema";

interface AddressRepeaterProps {
  control: Control<PartyFormValues>;
  register: UseFormRegister<PartyFormValues>;
  setValue: UseFormSetValue<PartyFormValues>;
  watch: UseFormWatch<PartyFormValues>;
  errors?: FieldErrors<PartyFormValues>;
}

interface AddressItemProps {
  index: number;
  control: Control<PartyFormValues>;
  register: UseFormRegister<PartyFormValues>;
  setValue: UseFormSetValue<PartyFormValues>;
  /** Left out when the address cannot be removed. */
  onRemove?: (index: number) => void;
  errors?: FieldErrors<PartyFormValues>;
}

/**
 * Memoized individual address item component.
 * Isolates re-renders to only the card being typed into and preserves stable callback identity
 * for LocationCascadeSelect, preventing un-needed cascade selector re-evaluations across cards.
 */
const AddressItem = React.memo(function AddressItem({
  index,
  control,
  register,
  setValue,
  onRemove,
  errors,
}: AddressItemProps) {
  // The first address is the billing one; the rest are shipping, numbered
  // from 1.
  const isShipping = index > 0;

  // useWatch (not watch) so this memoised card re-renders itself when a value
  // changes; watch() only re-renders the parent form, which this card skips,
  // so the selects snapped back to blank after picking a country.
  const [countryId, stateId, cityId, heading] = useWatch({
    control,
    name: [
      `addresses.${index}.country_id`,
      `addresses.${index}.state_id`,
      `addresses.${index}.city_id`,
      isShipping ? `addresses.${index}.address_label` : "party_name",
    ],
  });

  const handleCountryChange = useCallback(
    (val: string) =>
      setValue(`addresses.${index}.country_id`, val || null, {
        shouldDirty: true,
        shouldValidate: true,
      }),
    [setValue, index],
  );

  const handleStateChange = useCallback(
    (val: string) =>
      setValue(`addresses.${index}.state_id`, val || null, {
        shouldDirty: true,
        shouldValidate: true,
      }),
    [setValue, index],
  );

  const handleCityChange = useCallback(
    (val: string) =>
      setValue(`addresses.${index}.city_id`, val || null, {
        shouldDirty: true,
        shouldValidate: true,
      }),
    [setValue, index],
  );

  const handleRemove = useCallback(() => {
    onRemove?.(index);
  }, [onRemove, index]);

  return (
    <div
      className="altrex-repeater-card"
      style={{
        border: "1px solid var(--altrex-border)",
        borderRadius: "0.5rem",
        padding: "1rem",
        background: "var(--altrex-surface)",
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "0.75rem",
          paddingBottom: "0.5rem",
          borderBottom: "1px solid var(--altrex-line)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            flex: 1,
            minWidth: 0,
          }}
        >
          {isShipping && (
            <span
              style={{
                width: "1.375rem",
                flexShrink: 0,
                height: "1.375rem",
                borderRadius: "50%",
                background: "var(--altrex-hover)",
                color: "var(--altrex-text)",
                display: "grid",
                placeItems: "center",
                fontSize: "0.75rem",
                fontWeight: 700,
              }}
            >
              {index}
            </span>
          )}
          <span
            style={{
              fontSize: "0.875rem",
              fontWeight: 700,
              color: "var(--altrex-text)",
            }}
          >
            {heading ||
              (isShipping ? `Shipping address ${index}` : "Billing address")}
          </span>
        </div>

        {onRemove && (
          <button
            type="button"
            onClick={handleRemove}
            className="altrex-icon-button"
            style={{
              width: "min(100%, 1.75rem)",
              height: "1.75rem",
              minWidth: "min(100%, 1.75rem)",
              minHeight: "1.75rem",
              color: "var(--altrex-danger-text)",
            }}
            title={
              isShipping ? "Remove shipping address" : "Remove billing address"
            }
            aria-label={
              isShipping ? "Remove shipping address" : "Remove billing address"
            }
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>

      <div
        className="altrex-form-grid"
        style={{
          display: "grid",
          gridTemplateColumns: fluidColumns(2),
          gap: FORM_GAP,
        }}
      >
        {isShipping && (
          <>
            <label className="altrex-field">
              <span>Address Label *</span>
              <input
                type="text"
                className="altrex-input"
                placeholder="Name printed under Shipped To"
                {...register(`addresses.${index}.address_label`)}
              />
              {errors?.addresses?.[index]?.address_label && (
                <span className="altrex-field-error">
                  {errors.addresses[index].address_label.message}
                </span>
              )}
            </label>
            <label className="altrex-field">
              <span>GST Number</span>
              <input
                type="text"
                className="altrex-input"
                placeholder="This location's GSTIN"
                {...register(`addresses.${index}.gst_no`)}
              />
            </label>
          </>
        )}

        <label className="altrex-field">
          <span>Attention / Recipient Name</span>
          <input
            type="text"
            className="altrex-input"
            placeholder="Contact person at address"
            {...register(`addresses.${index}.attention_to`)}
          />
        </label>

        <label className="altrex-field">
          <span>Phone</span>
          <input
            type="text"
            className="altrex-input"
            placeholder="Address phone"
            {...register(`addresses.${index}.phone`)}
          />
        </label>

        <label className="altrex-field" style={{ gridColumn: "1 / -1" }}>
          <span>Address Line 1 *</span>
          <input
            type="text"
            className="altrex-input"
            placeholder="Building, street, area"
            {...register(`addresses.${index}.address_line1`)}
          />
          {errors?.addresses?.[index]?.address_line1 && (
            <span className="altrex-field-error">
              {errors.addresses[index].address_line1.message}
            </span>
          )}
        </label>

        <label className="altrex-field" style={{ gridColumn: "1 / -1" }}>
          <span>Address Line 2</span>
          <input
            type="text"
            className="altrex-input"
            placeholder="Apartment, suite, unit (optional)"
            {...register(`addresses.${index}.address_line2`)}
          />
        </label>

        {/* Cascading Country -> State -> City */}
        <LocationCascadeSelect
          countryId={countryId}
          stateId={stateId}
          cityId={cityId}
          onCountryChange={handleCountryChange}
          onStateChange={handleStateChange}
          onCityChange={handleCityChange}
        />

        <label className="altrex-field">
          <span>Pincode / Postal Code</span>
          <input
            type="text"
            className="altrex-input"
            placeholder="e.g. 380001"
            {...register(`addresses.${index}.pincode`)}
          />
        </label>
      </div>
    </div>
  );
});

export function AddressRepeater({
  control,
  register,
  setValue,
  watch,
  errors,
}: AddressRepeaterProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "addresses",
  });

  const item = (index: number, removable: boolean) => (
    <AddressItem
      key={fields[index].id}
      index={index}
      control={control}
      register={register}
      setValue={setValue}
      onRemove={removable ? remove : undefined}
      errors={errors}
    />
  );
  const shippingCount = Math.max(fields.length - 1, 0);

  return (
    <>
      <AddressSection
        title="Billing Address"
        hint="Printed as Bill To, under the party's name"
        action={
          fields.length === 0 && (
            <AddButton
              label="Add Billing Address"
              onClick={() => append(blankAddress("billing"))}
            />
          )
        }
      >
        {fields.length > 0 ? (
          // Removing it would turn the first shipping address into billing.
          item(0, shippingCount === 0)
        ) : (
          <EmptyNote>No billing address added yet.</EmptyNote>
        )}
      </AddressSection>

      {fields.length > 0 && (
        <AddressSection
          title={`Shipping Addresses (${shippingCount})`}
          hint="Delivery locations, each with its own GST number"
          action={
            <AddButton
              label="Add Shipping Address"
              onClick={() => append(blankAddress("shipping"))}
            />
          }
        >
          {shippingCount > 0 ? (
            fields.slice(1).map((_, i) => item(i + 1, true))
          ) : (
            <EmptyNote>
              No shipping addresses. Documents ship to the billing address.
            </EmptyNote>
          )}
        </AddressSection>
      )}
    </>
  );
}

function AddressSection({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="altrex-repeater-section" aria-label={title}>
      <div
        className="altrex-repeater-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.75rem",
          marginBottom: "0.75rem",
        }}
      >
        <div>
          <h4
            style={{
              margin: 0,
              fontSize: "0.9375rem",
              fontWeight: 700,
              color: "var(--altrex-text)",
            }}
          >
            {title}
          </h4>
          <span style={{ fontSize: "0.8125rem", color: "var(--altrex-muted)" }}>
            {hint}
          </span>
        </div>
        {action}
      </div>
      <div
        style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}
      >
        {children}
      </div>
    </section>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="altrex-button altrex-button-secondary"
      style={{
        height: "2rem",
        fontSize: "0.8125rem",
        padding: "0 0.625rem",
        display: "flex",
        alignItems: "center",
        gap: "0.375rem",
        flexShrink: 0,
      }}
    >
      <Plus size={14} />
      <span>{label}</span>
    </button>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        padding: "1.25rem",
        border: "1px dashed var(--altrex-border)",
        borderRadius: "0.5rem",
        textAlign: "center",
        background: "var(--altrex-canvas)",
        color: "var(--altrex-muted)",
        fontSize: "0.875rem",
      }}
    >
      <MapPin size={24} style={{ margin: "0 auto 0.5rem", opacity: 0.6 }} />
      <p style={{ margin: 0 }}>{children}</p>
    </div>
  );
}
