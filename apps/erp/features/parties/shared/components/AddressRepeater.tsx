"use client";

import { LocationCascadeSelect } from "@/components/shared/LocationCascadeSelect";
import { FORM_GAP, fluidColumns } from "@/lib/ui/fluid-grid";
import { MapPin, Plus, Trash2 } from "lucide-react";
import React, { useCallback } from "react";
import {
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
  type UseFormWatch,
  useFieldArray,
  useWatch,
} from "react-hook-form";
import type { PartyFormValues } from "../schema";

import { Select } from "@/components/shared/Select";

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
  onRemove: (index: number) => void;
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
  // useWatch (not watch) so this memoised card re-renders itself when a value
  // changes; watch() only re-renders the parent form, which this card skips,
  // so the selects snapped back to blank after picking a country.
  const [countryId, stateId, cityId, addressLabel] = useWatch({
    control,
    name: [
      `addresses.${index}.country_id`,
      `addresses.${index}.state_id`,
      `addresses.${index}.city_id`,
      `addresses.${index}.address_label`,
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
    onRemove(index);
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
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span
            style={{
              width: "min(100%, 1.375rem)",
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
            {index + 1}
          </span>
          <span
            style={{
              fontSize: "0.875rem",
              fontWeight: 700,
              color: "var(--altrex-text)",
            }}
          >
            {addressLabel || `Address #${index + 1}`}
          </span>
        </div>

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
          title="Remove Address"
          aria-label="Remove Address"
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div
        className="altrex-form-grid"
        style={{
          display: "grid",
          gridTemplateColumns: fluidColumns(2),
          gap: FORM_GAP,
        }}
      >
        <label className="altrex-field">
          <span>Address Label *</span>
          <input
            type="text"
            className="altrex-input"
            placeholder="e.g. Head Office, Warehouse"
            {...register(`addresses.${index}.address_label`)}
          />
          {errors?.addresses?.[index]?.address_label && (
            <span className="altrex-field-error">
              {errors.addresses[index].address_label.message}
            </span>
          )}
        </label>

        <label className="altrex-field">
          <span>Address Type</span>
          <Select
            className="altrex-input altrex-select"
            {...register(`addresses.${index}.address_type`)}
          >
            <option value="billing">Billing Address</option>
            <option value="shipping">Shipping Address</option>
            <option value="both">Both (Billing & Shipping)</option>
          </Select>
        </label>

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

  const handleAddAddress = () => {
    append({
      address_type: "billing",
      address_label:
        fields.length === 0 ? "Head Office" : `Branch ${fields.length + 1}`,
      attention_to: "",
      phone: "",
      address_line1: "",
      address_line2: "",
      country_id: null,
      state_id: null,
      city_id: null,
      pincode: "",
    });
  };

  return (
    <div className="altrex-repeater-section">
      <div
        className="altrex-repeater-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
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
            Addresses ({fields.length})
          </h4>
          <span style={{ fontSize: "0.8125rem", color: "var(--altrex-muted)" }}>
            Manage billing, shipping, and branch locations
          </span>
        </div>
        <button
          type="button"
          onClick={handleAddAddress}
          className="altrex-button altrex-button-secondary"
          style={{
            height: "2rem",
            fontSize: "0.8125rem",
            padding: "0 0.625rem",
            display: "flex",
            alignItems: "center",
            gap: "0.375rem",
          }}
        >
          <Plus size={14} />
          <span>Add Address</span>
        </button>
      </div>

      {fields.length === 0 && (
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
          <p style={{ margin: 0 }}>
            No addresses added yet. Click &quot;Add Address&quot; above.
          </p>
        </div>
      )}

      <div
        style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}
      >
        {fields.map((field, index) => (
          <AddressItem
            key={field.id}
            index={index}
            control={control}
            register={register}
            setValue={setValue}
            onRemove={remove}
            errors={errors}
          />
        ))}
      </div>
    </div>
  );
}
