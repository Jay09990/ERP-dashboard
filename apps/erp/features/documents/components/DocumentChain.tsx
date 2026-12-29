"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import type { DocumentType } from "./DocumentForm";

import { documentNumberOf } from "../document-ref";
import { isReadyForNext } from "../status-flows";

type Stage = {
  key: DocumentType | "grn" | "payment";
  label: string;
  href?: string;
};

const SALES_CHAIN: Stage[] = [
  { key: "quotation", label: "Quotation", href: "/sales/quotations" },
  { key: "sales_order", label: "Sales Order", href: "/sales/orders" },
  {
    key: "delivery_challan",
    label: "Delivery Challan",
    href: "/sales/challans",
  },
  { key: "sales_invoice", label: "Invoice", href: "/sales/invoices" },
  { key: "credit_note", label: "Credit Note", href: "/sales/credit-notes" },
];

const PROFORMA_CHAIN: Stage[] = [
  { key: "quotation", label: "Quotation", href: "/sales/quotations" },
  { key: "sales_order", label: "Sales Order", href: "/sales/orders" },
  { key: "proforma", label: "Proforma", href: "/sales/proformas" },
  { key: "sales_invoice", label: "Invoice", href: "/sales/invoices" },
  { key: "payment", label: "Payment" },
];

const PURCHASE_CHAIN: Stage[] = [
  { key: "purchase_order", label: "Purchase Order", href: "/purchase/orders" },
  { key: "grn", label: "Goods Receipt", href: "/procurement/grn" },
  {
    key: "purchase_invoice",
    label: "Purchase Invoice",
    href: "/purchase/invoices",
  },
  { key: "debit_note", label: "Debit Note", href: "/purchase/debit-notes" },
];

function chainFor(docType: DocumentType): Stage[] {
  if (docType === "proforma") return PROFORMA_CHAIN;
  if (
    docType === "purchase_order" ||
    docType === "purchase_invoice" ||
    docType === "debit_note"
  ) {
    return PURCHASE_CHAIN;
  }
  return SALES_CHAIN;
}

/** The document this one was created from, when the record says so. */
function sourceReference(
  doc: Record<string, unknown>,
  docType: DocumentType,
): string | null {
  // Its own number is not where it came from.
  const own = documentNumberOf(doc, docType);
  const pick = (...keys: string[]) =>
    keys
      .map((k) => doc[k])
      .find((v) => v != null && v !== "" && String(v) !== own);
  const quotation = pick("quotation_no");
  if (quotation) return `From quotation ${quotation}`;
  const order = pick("sales_order_no", "so_no");
  if (order) return `From sales order ${order}`;
  const invoice = pick(
    "invoice_no",
    "sales_invoice_no",
    "purchase_invoice_no",
    "pi_no",
  );
  if (invoice) return `Against invoice ${invoice}`;
  const po = pick("purchase_order_no", "po_number");
  if (po) return `From purchase order ${po}`;
  const customerPo = pick("customer_po_no", "po_no");
  if (customerPo) return `Customer PO ${customerPo}`;
  return null;
}

/**
 * Where this document sits in its business flow, what it came from, and the
 * next step. Earlier stages are ticked; later ones link to their lists.
 */
export function DocumentChain({
  docType,
  doc,
}: {
  docType: DocumentType;
  doc: Record<string, unknown>;
}) {
  const chain = chainFor(docType);
  const index = chain.findIndex((stage) => stage.key === docType);
  const status = String(doc.status ?? "draft").toLowerCase();
  const ready = isReadyForNext(status);
  const next = index >= 0 ? chain[index + 1] : undefined;
  const reference = sourceReference(doc, docType);

  return (
    <nav className="doc-chain" aria-label="Document flow">
      <ol>
        {chain.map((stage, i) => {
          const state =
            i < index ? "done" : i === index ? "current" : "upcoming";
          const content = (
            <>
              {state === "done" && <Check size={12} aria-hidden="true" />}
              {stage.label}
            </>
          );
          return (
            <li
              key={stage.key}
              className={`doc-chain-step is-${state}`}
              aria-current={state === "current" ? "step" : undefined}
            >
              {state !== "current" && stage.href ? (
                <Link href={stage.href}>{content}</Link>
              ) : (
                <span>{content}</span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="doc-chain-foot">
        {reference && <span>{reference}</span>}
        {next?.href && (
          <Link
            href={next.href}
            className={`doc-chain-next ${ready ? "is-ready" : ""}`}
            title={
              ready
                ? undefined
                : "Move this document out of Draft first, then continue to the next step"
            }
          >
            {ready ? "Next:" : "After draft:"} {next.label}
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        )}
      </div>
    </nav>
  );
}
