"use client";

import {
  DataTable,
  FilterBar,
  LoadingState,
  StatusPill,
  confirmDialog,
} from "@altrex/ui";
import { useState } from "react";
import { useCustomers, useDeleteCustomer } from "../api";
import type { PartyFormValues } from "../schema";
import { PartyForm } from "./PartyForm";

export function CustomerList() {
  const { data: customers = [], isLoading, error } = useCustomers();
  const deleteCustomer = useDeleteCustomer();
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] =
    useState<PartyFormValues | null>(null);

  const handleAdd = () => {
    setEditingCustomer(null);
    setShowForm(true);
  };

  const handleEdit = (customer: PartyFormValues) => {
    setEditingCustomer(customer);
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (
      await confirmDialog({
        title: "Are you sure you want to delete this customer?",
        destructive: true,
      })
    ) {
      deleteCustomer.mutate(id);
    }
  };

  const handleSubmit = (values: PartyFormValues) => {
    // TODO: Implement create/update logic
    console.log("Customer form submitted:", values);
    setShowForm(false);
    setEditingCustomer(null);
  };

  if (isLoading) {
    return <LoadingState message="Loading customer records..." />;
  }

  if (error) {
    return (
      <div className="altrex-table-state altrex-table-state-error">
        <span>Error loading customers</span>
      </div>
    );
  }

  if (customers.length === 0) {
    return (
      <div className="altrex-table-state">
        <span>No customers found</span>
        <button
          onClick={handleAdd}
          className="altrex-button altrex-button-primary mt-4"
        >
          Add Customer
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="altrex-page-header">
        <div>
          <span className="altrex-eyebrow">Party Management</span>
          <h1>Customers</h1>
        </div>
        <button
          onClick={handleAdd}
          className="altrex-button altrex-button-primary"
        >
          Add Customer
        </button>
      </div>

      <FilterBar>
        <input
          className="altrex-input"
          aria-label="Search customers"
          placeholder="Search customers"
        />
        <StatusPill status="Active" />
      </FilterBar>

      <DataTable
        defaultSort={{ key: "party_name", dir: "asc" }}
        columns={[
          { key: "party_name", label: "Customer Name" },
          { key: "email", label: "Email" },
          { key: "phone", label: "Phone" },
          { key: "gst_no", label: "GST Number" },
          { key: "status", label: "Status" },
          {
            key: "id",
            label: "Actions",
            render: (customer) => (
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  onClick={() => handleEdit(customer as any)}
                  className="altrex-button altrex-button-secondary"
                  style={{ padding: "0.25rem 0.5rem", fontSize: "0.8125rem" }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => customer.id && handleDelete(customer.id)}
                  className="altrex-button altrex-button-danger"
                  style={{ padding: "0.25rem 0.5rem", fontSize: "0.8125rem" }}
                >
                  Delete
                </button>
              </div>
            ),
          },
        ]}
        data={customers}
      />

      {showForm && (
        <div className="altrex-dialog-backdrop">
          <div className="altrex-dialog">
            <div className="altrex-dialog-header">
              <h2 className="altrex-dialog-title">
                {editingCustomer ? "Edit Customer" : "Add Customer"}
              </h2>
              <button
                onClick={() => {
                  setShowForm(false);
                  setEditingCustomer(null);
                }}
                className="altrex-icon-button"
              >
                ✕
              </button>
            </div>
            <div className="altrex-dialog-body">
              <PartyForm
                partyType="customer"
                initialValues={editingCustomer || undefined}
                onSubmit={handleSubmit}
                isSubmitting={false}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
