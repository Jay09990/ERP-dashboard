"use client";

import {
  extractRecords,
  formatDisplayDate,
  getDocumentAmount,
  getDocumentDate,
  toNumber,
} from "@/features/dashboard/utils";
import {
  creditNoteApi,
  debitNoteApi,
  deliveryChallanApi,
  invoiceApi,
  purchaseInvoiceApi,
  purchaseOrderApi,
  quotationApi,
  salesOrderApi,
} from "@/features/documents/api";
import type { DocumentType } from "@/features/documents/components/DocumentForm";
import { projectApi } from "@/features/projects/api";
import { shortInr } from "@/features/projects/components/ProjectCockpit";
import { BentoGrid, BentoTile, StatusPill } from "@altrex/ui";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import {
  AGING_BUCKETS,
  CLOSED,
  type Row,
  agingBuckets,
  docNumber,
  outstandingOf,
  status,
} from "../aging";
type Kind = "customer" | "vendor";

type Source = {
  label: string;
  /** Left out for projects, which are not documents. */
  docType?: DocumentType;
  href: string;
  rows: Row[];
};

const mine = (data: unknown, partyId: string) =>
  extractRecords(data).filter(
    (row) =>
      String(row.party_id ?? row.customer_id ?? row.vendor_id) === partyId,
  );

function CustomerInsights({ partyId }: { partyId: string }) {
  // Each list is shared with the dashboard and list pages through the cache.
  const quotations = quotationApi.useList();
  const orders = salesOrderApi.useList();
  const challans = deliveryChallanApi.useList();
  const invoices = invoiceApi.useList();
  const credits = creditNoteApi.useList();
  const projects = projectApi.useList();
  const loading = [
    quotations,
    orders,
    challans,
    invoices,
    credits,
    projects,
  ].some((q) => q.isLoading);
  return (
    <InsightsView
      kind="customer"
      loading={loading}
      sources={[
        {
          label: "Quotation",
          docType: "quotation",
          href: "/sales/quotations",
          rows: mine(quotations.data, partyId),
        },
        {
          label: "Sales order",
          docType: "sales_order",
          href: "/sales/orders",
          rows: mine(orders.data, partyId),
        },
        {
          label: "Delivery challan",
          docType: "delivery_challan",
          href: "/sales/challans",
          rows: mine(challans.data, partyId),
        },
        {
          label: "Invoice",
          docType: "sales_invoice",
          href: "/sales/invoices",
          rows: mine(invoices.data, partyId),
        },
        {
          label: "Credit note",
          docType: "credit_note",
          href: "/sales/credit-notes",
          rows: mine(credits.data, partyId),
        },
        {
          label: "Project",
          href: "/projects",
          rows: mine(projects.data, partyId),
        },
      ]}
    />
  );
}

function VendorInsights({ partyId }: { partyId: string }) {
  const pos = purchaseOrderApi.useList();
  const bills = purchaseInvoiceApi.useList();
  const debits = debitNoteApi.useList();
  const loading = [pos, bills, debits].some((q) => q.isLoading);
  return (
    <InsightsView
      kind="vendor"
      loading={loading}
      sources={[
        {
          label: "Purchase order",
          docType: "purchase_order",
          href: "/purchase/orders",
          rows: mine(pos.data, partyId),
        },
        {
          label: "Purchase invoice",
          docType: "purchase_invoice",
          href: "/purchase/invoices",
          rows: mine(bills.data, partyId),
        },
        {
          label: "Debit note",
          docType: "debit_note",
          href: "/purchase/debit-notes",
          rows: mine(debits.data, partyId),
        },
      ]}
    />
  );
}

/**
 * 360° view of one customer or vendor: money position, aging of what is owed
 * and a timeline of every document with them.
 */
export function PartyInsights({
  kind,
  partyId,
}: { kind: Kind; partyId: string }) {
  return kind === "customer" ? (
    <CustomerInsights partyId={partyId} />
  ) : (
    <VendorInsights partyId={partyId} />
  );
}

function InsightsView({
  kind,
  loading,
  sources,
}: {
  kind: Kind;
  loading: boolean;
  sources: Source[];
}) {
  const isCustomer = kind === "customer";
  const billRows =
    sources.find((s) =>
      isCustomer ? s.label === "Invoice" : s.label === "Purchase invoice",
    )?.rows ?? [];
  const liveBills = billRows.filter((r) => !CLOSED.has(status(r)));
  const billed = liveBills.reduce((sum, r) => sum + getDocumentAmount(r), 0);
  const owed = liveBills.reduce((sum, r) => sum + outstandingOf(r), 0);
  const aging = agingBuckets(billRows);
  const overdue = owed - aging.current;

  const openSource = isCustomer
    ? sources.find((s) => s.label === "Quotation")
    : sources.find((s) => s.label === "Purchase order");
  const openRows = (openSource?.rows ?? []).filter((r) =>
    ["draft", "approved", "sent", "pending"].includes(status(r)),
  );
  const openValue = openRows.reduce((sum, r) => sum + getDocumentAmount(r), 0);
  const activeProjects = isCustomer
    ? (sources.find((s) => s.label === "Project")?.rows ?? []).filter(
        (r) => !["completed", "closed", "cancelled"].includes(status(r)),
      ).length
    : 0;

  const timeline = sources
    .flatMap((source) =>
      source.rows.map((row) => {
        const date =
          getDocumentDate(row) ??
          (row.start_date as string | undefined) ??
          null;
        return {
          key: `${source.label}-${docNumber(row, source.docType) ?? JSON.stringify(row).length}-${date}`,
          label: source.label,
          href: source.href,
          number:
            docNumber(row, source.docType) ??
            (row.project_name as string | undefined) ??
            null,
          status: String(row.status ?? ""),
          amount: getDocumentAmount(row) || toNumber(row.contract_value),
          date,
          time: date ? new Date(date).getTime() || 0 : 0,
        };
      }),
    )
    .sort((a, b) => b.time - a.time);

  const agingMax = Math.max(owed, 1);

  return (
    <BentoGrid
      label={isCustomer ? "Customer at a glance" : "Vendor at a glance"}
    >
      <BentoTile title={isCustomer ? "Billed to date" : "Purchased to date"}>
        <strong className="party-kpi">
          {loading ? "…" : shortInr(billed)}
        </strong>
        <small className="party-kpi-foot">
          {liveBills.length} {isCustomer ? "invoice" : "bill"}
          {liveBills.length === 1 ? "" : "s"}
        </small>
      </BentoTile>
      <BentoTile title={isCustomer ? "To collect" : "To pay"}>
        <strong className={`party-kpi ${overdue > 0 ? "money-bad" : ""}`}>
          {loading ? "…" : shortInr(owed)}
        </strong>
        <small className="party-kpi-foot">
          {overdue > 0 ? `${shortInr(overdue)} overdue` : "Nothing overdue"}
        </small>
      </BentoTile>
      <BentoTile
        title={isCustomer ? "Open quotations" : "Open purchase orders"}
      >
        <strong className="party-kpi">{loading ? "…" : openRows.length}</strong>
        <small className="party-kpi-foot">{shortInr(openValue)} in play</small>
      </BentoTile>
      {isCustomer ? (
        <BentoTile title="Active projects">
          <strong className="party-kpi">
            {loading ? "…" : activeProjects}
          </strong>
          <small className="party-kpi-foot">
            <Link href="/projects">See projects</Link>
          </small>
        </BentoTile>
      ) : (
        <BentoTile title="Last activity">
          <strong className="party-kpi party-kpi-sm">
            {timeline[0]?.date ? formatDisplayDate(timeline[0].date) : "—"}
          </strong>
          <small className="party-kpi-foot">
            {timeline[0]?.label ?? "No documents yet"}
          </small>
        </BentoTile>
      )}

      <BentoTile
        title="Payment aging"
        detail={
          isCustomer
            ? "Unpaid invoices by days past due"
            : "Unpaid bills by days past due"
        }
        size="wide"
      >
        {owed <= 0 ? (
          <p className="cockpit-empty">Nothing outstanding.</p>
        ) : (
          <>
            <div className="aging-bar" aria-hidden="true">
              {AGING_BUCKETS.map((b) =>
                aging[b.key] > 0 ? (
                  <i
                    key={b.key}
                    className={`is-${b.key}`}
                    style={{ width: `${(aging[b.key] / agingMax) * 100}%` }}
                  />
                ) : null,
              )}
            </div>
            <dl className="aging-legend">
              {AGING_BUCKETS.map((b) => (
                <div key={b.key}>
                  <dt>
                    <span className={`aging-dot is-${b.key}`} />
                    {b.label}
                  </dt>
                  <dd>{shortInr(aging[b.key])}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </BentoTile>

      <BentoTile
        title="Timeline"
        detail="Every document with them, newest first"
        size="wide"
      >
        {loading ? (
          <p className="cockpit-empty">Loading documents…</p>
        ) : timeline.length === 0 ? (
          <p className="cockpit-empty">No documents yet.</p>
        ) : (
          <ol className="party-timeline">
            {timeline.slice(0, 8).map((entry) => (
              <li key={entry.key}>
                <Link href={entry.href}>
                  <span className="party-tl-dot" aria-hidden="true" />
                  <span className="party-tl-main">
                    <b>
                      {entry.label}
                      {entry.number ? ` ${entry.number}` : ""}
                    </b>
                    <small>
                      {entry.date ? formatDisplayDate(entry.date) : "No date"}
                      {entry.amount ? ` · ${shortInr(entry.amount)}` : ""}
                    </small>
                  </span>
                  <StatusPill status={entry.status || null} />
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </BentoTile>
    </BentoGrid>
  );
}
