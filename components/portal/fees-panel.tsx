"use client";

import { useState, type FormEvent } from "react";
import { FileCheck2, Loader2, Printer, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type InvoiceItem = { id: string; kind: string; description: string; amount: string };

type Invoice = {
  id: string;
  invoiceNo: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  status: string;
  totalAmount: string;
  paidAmount: string;
  admission: { student: { legalName: string } };
  items: InvoiceItem[];
  paymentAllocations: {
    amount: string;
    payment: {
      id: string;
      method: string;
      status: string;
      providerRef: string | null;
      receipt: { receiptNo: string; issuedAt: string } | null;
    };
  }[];
};

export function FeesPanel({ title }: { title: string }) {
  const { data, loading, error, setError, reload: load } = useApiData<{ invoices: Invoice[] }>("/api/me/invoices");
  const invoices = data?.invoices ?? [];
  const { busyKey, isBusy, run } = useBusyAction();
  const [notice, setNotice] = useState<string | null>(null);

  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"BANK_TRANSFER" | "QR">("BANK_TRANSFER");
  const [providerRef, setProviderRef] = useState("");

  const firstUnpaidId =
    invoices.find((i) => i.status !== "PAID" && i.status !== "VOID")?.id ?? "";
  const resolvedInvoiceId = invoiceId || firstUnpaidId;

  async function submitProof(e: FormEvent) {
    e.preventDefault();
    await run("submit-payment", async () => {
      setError(null);
      setNotice(null);
      const res = await fetch("/api/me/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: resolvedInvoiceId,
          amount: Number(amount),
          method,
          providerRef,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not submit payment reference");
        return;
      }
      setNotice(
        "Manual payment reference submitted (PENDING). A receipt will be issued once hostel accounts verify it.",
      );
      setAmount("");
      setProviderRef("");
      await load();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">{title}</h1>
          <p className="text-sm text-muted-foreground">
            View itemized monthly invoices, verified receipts, or submit a manual bank/QR transfer
            reference.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" /> Print / Save PDF
          </Button>
          <Button variant="outline" size="sm" disabled={loading || isBusy} onClick={() => void load()}>
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading invoices...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            {invoices.length === 0 ? (
              <div className="rounded-2xl border bg-white p-8 text-center text-sm text-muted-foreground">
                No invoices available yet.
              </div>
            ) : (
              invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-heading text-base font-bold">
                        {inv.invoiceNo} · {inv.admission.student.legalName}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Period: {inv.periodStart.slice(0, 10)} to {inv.periodEnd.slice(0, 10)} ·
                        Due: {inv.dueDate.slice(0, 10)}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#FCEBF1] px-2.5 py-0.5 text-xs font-semibold text-[#7a1640]">
                      {inv.status}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 border-t pt-3 text-xs">
                    {inv.items.map((item) => (
                      <div key={item.id} className="flex justify-between">
                        <span>{item.description}</span>
                        <span>NPR {item.amount}</span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t pt-1.5 text-sm font-bold">
                      <span>Total / Paid</span>
                      <span>
                        NPR {inv.totalAmount} / NPR {inv.paidAmount}
                      </span>
                    </div>
                  </div>

                  {inv.paymentAllocations.length > 0 && (
                    <div className="mt-3 space-y-1 border-t pt-2 text-xs">
                      {inv.paymentAllocations.map((pa, idx) => (
                        <div key={idx} className="flex items-center justify-between text-emerald-700">
                          <span className="flex items-center gap-1">
                            <FileCheck2 className="size-3.5" />
                            {pa.payment.receipt
                              ? `Receipt ${pa.payment.receipt.receiptNo}`
                              : `Payment (${pa.payment.status})`}
                          </span>
                          <span>
                            NPR {pa.amount} ({pa.payment.method})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={submitProof}
            className="h-fit space-y-3 rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
          >
            <h2 className="font-heading text-base font-bold">Submit Manual Payment Reference</h2>
            <p className="text-xs text-muted-foreground">
              Online payment gateway integration is disabled for now. Record your bank transfer or
              QR reference here for admin verification.
            </p>
            <div>
              <Label>Invoice</Label>
              <select
                value={resolvedInvoiceId}
                onChange={(e) => setInvoiceId(e.target.value)}
                required
                className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
              >
                <option value="">Select Invoice...</option>
                {invoices
                  .filter((i) => i.status !== "PAID" && i.status !== "VOID")
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.invoiceNo} (NPR {i.totalAmount})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <Label>Amount (NPR) *</Label>
              <Input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="mt-1"
              />
            </div>
            <div>
              <Label>Method</Label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as "BANK_TRANSFER" | "QR")}
                className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
              >
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="QR">QR Payment</option>
              </select>
            </div>
            <div>
              <Label>Transaction Reference ID *</Label>
              <Input
                value={providerRef}
                onChange={(e) => setProviderRef(e.target.value)}
                placeholder="e.g. TXN-9812345"
                required
                className="mt-1"
              />
            </div>
            <Button
              type="submit"
              disabled={isBusy || !resolvedInvoiceId}
              className="w-full bg-[#B80B45] text-white hover:bg-[#990838]"
            >
              {busyKey === "submit-payment" && <Loader2 className="size-4 animate-spin" />}
              {busyKey === "submit-payment" ? "Submitting..." : "Submit Payment Reference"}
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
