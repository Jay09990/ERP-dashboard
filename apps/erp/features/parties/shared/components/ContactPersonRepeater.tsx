"use client";

import { FORM_GAP, fluidColumns } from "@/lib/ui/fluid-grid";

import { Checkbox } from "@altrex/ui";
import { Plus, Trash2, User } from "lucide-react";
import {
  type Control,
  Controller,
  type UseFormRegister,
  type UseFormSetValue,
  useFieldArray,
  useWatch,
} from "react-hook-form";
import type { PartyFormValues } from "../schema";

interface ContactPersonRepeaterProps {
  control: Control<PartyFormValues>;
  register: UseFormRegister<PartyFormValues>;
  setValue: UseFormSetValue<PartyFormValues>;
  errors?: any;
}

export function ContactPersonRepeater({
  control,
  register,
  setValue,
  errors,
}: ContactPersonRepeaterProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "contactPersons",
  });

  const persons = useWatch({ control, name: "contactPersons" }) ?? [];

  const handleAddPerson = () => {
    append({
      name: "",
      email: "",
      phone: "",
      // The first contact added becomes primary by default.
      is_primary: fields.length === 0,
    });
  };

  /** Only one primary contact: checking one clears the others. */
  const makePrimary = (index: number, checked: boolean) => {
    persons.forEach((_, i) => {
      setValue(
        `contactPersons.${i}.is_primary`,
        checked
          ? i === index
          : i === index
            ? false
            : Boolean(persons[i]?.is_primary),
        { shouldDirty: true },
      );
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
            Contact Persons ({fields.length})
          </h4>
          <span style={{ fontSize: "0.8125rem", color: "var(--altrex-muted)" }}>
            Key representatives, department leads, or account managers
          </span>
        </div>
        <button
          type="button"
          onClick={handleAddPerson}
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
          <span>Add Contact</span>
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
          <User size={24} style={{ margin: "0 auto 0.5rem", opacity: 0.6 }} />
          <p style={{ margin: 0 }}>
            No additional contact persons. Click &quot;Add Contact&quot; above.
          </p>
        </div>
      )}

      <div
        style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}
      >
        {fields.map((field, index) => (
          <div
            key={field.id}
            className="altrex-repeater-card"
            style={{
              border: "1px solid var(--altrex-border)",
              borderRadius: "0.5rem",
              padding: "0.875rem",
              background: "var(--altrex-surface)",
              position: "relative",
              paddingRight: "3.25rem",
              display: "grid",
              gridTemplateColumns: fluidColumns(3, FORM_GAP, 10.75),
              gap: FORM_GAP,
              alignItems: "flex-start",
            }}
          >
            <label className="altrex-field" style={{ margin: 0 }}>
              <span style={{ fontSize: "0.8125rem" }}>Name *</span>
              <input
                type="text"
                className="altrex-input"
                placeholder="e.g. John Doe"
                style={{ height: "2.25rem" }}
                {...register(`contactPersons.${index}.name`)}
              />
              {errors?.contactPersons?.[index]?.name && (
                <span className="altrex-field-error">
                  {errors.contactPersons[index].name.message}
                </span>
              )}
            </label>

            <label className="altrex-field" style={{ margin: 0 }}>
              <span style={{ fontSize: "0.8125rem" }}>Email</span>
              <input
                type="email"
                className="altrex-input"
                placeholder="email@example.com"
                style={{ height: "2.25rem" }}
                {...register(`contactPersons.${index}.email`)}
              />
              {errors?.contactPersons?.[index]?.email && (
                <span className="altrex-field-error">
                  {errors.contactPersons[index].email.message}
                </span>
              )}
            </label>

            <label className="altrex-field" style={{ margin: 0 }}>
              <span style={{ fontSize: "0.8125rem" }}>Phone *</span>
              <input
                type="text"
                className="altrex-input"
                placeholder="Direct mobile"
                style={{ height: "2.25rem" }}
                {...register(`contactPersons.${index}.phone`)}
              />
              {errors?.contactPersons?.[index]?.phone && (
                <span className="altrex-field-error">
                  {errors.contactPersons[index].phone.message}
                </span>
              )}
            </label>

            <Controller
              control={control}
              name={`contactPersons.${index}.is_primary`}
              render={({ field: f }) => (
                <label className="altrex-primary-contact">
                  <Checkbox
                    checked={Boolean(f.value)}
                    onCheckedChange={(v) => makePrimary(index, v === true)}
                  />
                  <span>Primary contact</span>
                </label>
              )}
            />

            <button
              type="button"
              onClick={() => remove(index)}
              className="altrex-icon-button"
              style={{
                width: "min(100%, 2rem)",
                height: "2rem",
                minWidth: "min(100%, 2rem)",
                minHeight: "2rem",
                position: "absolute",
                top: 36,
                right: 12,
                color: "var(--altrex-danger-text)",
              }}
              title="Remove contact"
              aria-label="Remove contact"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
