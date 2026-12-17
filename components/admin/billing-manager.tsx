"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type BillingData = {
  summary: {
    totalBilled: string;
    totalCollected: string;
    totalExpenses: string;
    outstanding: string;
  };
  invoices: {
    id: string;
    invoiceNo: string;
    status: string;
    totalAmount: string;
    paidAmount: string;
    dueDate: string;
    admission: { student: { legalName: string } };
  }[];
  payments: {
    id: string;
    amount: string;
    method: string;
    status: string;
    providerRef: string | null;
    createdAt: string;
    receipt: { receiptNo: string } | null;
  }[];
  expenses: {
    id: string;
    category: string;
    vendor: string | null;
    description: string | null;
    amount: string;
    expenseDate: string;
  }[];
  activeAdmissions: { id: string; student: { legalName: string } }[];
};

export function BillingManager() {
  const { data, loading, error, setError, reload: load } = useApiData<BillingData>("/api/admin/billing");
  const [notice, setNotice] = useState<string | null>(null);
  const { busyKey, isBusy, run } = useBusyAction();

  const [periodStart, setPeriodStart] = useState(
    new Date().toISOString().slice(0, 8) + "01",
  );
  const [periodEnd, setPeriodEnd] = useState(
    new Date().toISOString().slice(0, 8) + "28",
  );
  const [dueDate, setDueDate] = useState(
    new Date().toISOString().slice(0, 8) + "07",
  );

  const [payInvoiceId, setPayInvoiceId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("CASH");
  const [payRef, setPayRef] = useState("");

  const [expCategory, setExpCategory] = useState("FOOD");
  const [expVendor, setExpVendor] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));

  async function postBilling(key: string, payload: Record<string, unknown>, successMsg: string) {
    const out = await run(key, async () => {
      setError(null);
      setNotice(null);
      const res = await fetch("/api/admin/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Action failed");
        return false;
      }
      setNotice(successMsg);
      await load();
      return true;
    });
    return Boolean(out);
  }

  async function verifyPayment(id: string) {
    await run(`verify-${id}`, async () => {
      setError(null);
      const res = await fetch("/api/admin/billing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "VERIFY_PAYMENT", id }),
      });
      if (!res.ok) {
        const j = await res.json();
        setError(j.error ?? "Verification failed");
        return;
      }
      setNotice("Payment verified and immutable receipt issued.");
      await load();
    });
  }

  async function handleGenerateBatch(e: FormEvent) {
    e.preventDefault();
    await postBilling(
      "gen-invoices",
      { action: "GENERATE_MONTHLY_INVOICES", periodStart, periodEnd, dueDate },
      "Monthly invoices generated for active admissions.",
    );
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    const ok = await postBilling(
      "rec-payment",
      {
        action: "RECORD_PAYMENT",
        invoiceId: payInvoiceId || undefined,
        amount: Number(payAmount),
        method: payMethod,
        providerRef: payRef,
        verifyNow: true,
      },
      "Manual payment recorded and receipt issued.",
    );
    if (ok) {
      setPayAmount("");
      setPayRef("");
    }
  }

  async function handleRecordExpense(e: FormEvent) {
    e.preventDefault();
    const ok = await postBilling(
      "rec-expense",
      {
        action: "RECORD_EXPENSE",
        category: expCategory,
        vendor: expVendor,
        amount: Number(expAmount),
        expenseDate: expDate,
      },
      "Expense recorded.",
    );
    if (ok) {
      setExpVendor("");
      setExpAmount("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">Fees & Accounting</h1>
          <p className="text-sm text-muted-foreground">
            Monthly NPR invoicing, manual cash/bank/QR reconciliation, immutable receipts, and
            expenses.
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={loading || isBusy} onClick={() => void load()}>
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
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

      {loading || !data ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading ledger...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Billed", val: `NPR ${data.summary.totalBilled}` },
              { label: "Verified Collected", val: `NPR ${data.summary.totalCollected}` },
              { label: "Outstanding Receivables", val: `NPR ${data.summary.outstanding}` },
              { label: "Recorded Expenses", val: `NPR ${data.summary.totalExpenses}` },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-4 shadow-xs"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {s.label}
                </p>
                <p className="mt-2 font-heading text-xl font-bold text-[#B80B45]">{s.val}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <form
              onSubmit={handleGenerateBatch}
              className="space-y-3 rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
            >
              <h2 className="font-heading text-base font-bold">Generate Monthly Invoices</h2>
              <div>
                <Label>Period Start</Label>
                <Input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Period End</Label>
                <Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Due Date</Label>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1" />
              </div>
              <Button type="submit" disabled={isBusy} className="w-full bg-[#B80B45] text-white hover:bg-[#990838]">
                {busyKey === "gen-invoices" && <Loader2 className="size-4 animate-spin" />}
                {busyKey === "gen-invoices" ? "Generating..." : "Run Monthly Billing"}
              </Button>
            </form>

            <form
              onSubmit={handleRecordPayment}
              className="space-y-3 rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
            >
              <h2 className="font-heading text-base font-bold">Record Manual Payment</h2>
              <div>
                <Label>Allocate to Invoice</Label>
                <select
                  value={payInvoiceId}
                  onChange={(e) => setPayInvoiceId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-xs"
                >
                  <option value="">Unallocated / General</option>
                  {data.invoices
                    .filter((i) => i.status !== "PAID" && i.status !== "VOID")
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.invoiceNo} · {i.admission.student.legalName} (NPR {i.totalAmount})
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Amount (NPR) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Method</Label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="QR">QR (Manual Verify)</option>
                  </select>
                </div>
              </div>
              <div>
                <Label>Bank / Receipt Reference</Label>
                <Input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Optional reference ID"
                  className="mt-1"
                />
              </div>
              <Button type="submit" disabled={isBusy} className="w-full bg-[#B80B45] text-white hover:bg-[#990838]">
                {busyKey === "rec-payment" && <Loader2 className="size-4 animate-spin" />}
                {busyKey === "rec-payment" ? "Recording..." : "Record & Issue Receipt"}
              </Button>
            </form>

            <form
              onSubmit={handleRecordExpense}
              className="space-y-3 rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
            >
              <h2 className="font-heading text-base font-bold">Record Hostel Expense</h2>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Category</Label>
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
                  >
                    {["RENT", "FOOD", "PAYROLL", "UTILITIES", "MAINTENANCE", "MARKETING", "EQUIPMENT", "OTHER"].map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div>
                  <Label>Date</Label>
                  <Input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} className="mt-1" />
                </div>
              </div>
              <div>
                <Label>Vendor / Payee</Label>
                <Input value={expVendor} onChange={(e) => setExpVendor(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Amount (NPR) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  required
                  className="mt-1"
                />
              </div>
              <Button type="submit" disabled={isBusy} variant="outline" className="w-full">
                {busyKey === "rec-expense" && <Loader2 className="size-4 animate-spin" />}
                {busyKey === "rec-expense" ? "Saving..." : "Save Expense"}
              </Button>
            </form>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border bg-white p-5 shadow-xs">
              <h2 className="font-heading text-base font-bold">Recent Invoices</h2>
              <div className="mt-3 space-y-2">
                {data.invoices.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No invoices generated yet.</p>
                ) : (
                  data.invoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold">
                          {inv.invoiceNo} · {inv.admission.student.legalName}
                        </p>
                        <p className="text-muted-foreground">
                          Total NPR {inv.totalAmount} · Paid NPR {inv.paidAmount} · Due{" "}
                          {inv.dueDate.slice(0, 10)}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#FCEBF1] px-2.5 py-0.5 font-semibold text-[#7a1640]">
                        {inv.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border bg-white p-5 shadow-xs">
              <h2 className="font-heading text-base font-bold">Payments & Receipts</h2>
              <div className="mt-3 space-y-2">
                {data.payments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
                ) : (
                  data.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold">
                          NPR {p.amount} ({p.method})
                        </p>
                        <p className="text-muted-foreground">
                          {p.receipt ? `Receipt ${p.receipt.receiptNo}` : "Pending verification"}{" "}
                          {p.providerRef ? `· Ref: ${p.providerRef}` : ""}
                        </p>
                      </div>
                      {p.status === "PENDING" ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void verifyPayment(p.id)}
                          className="h-7 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                        >
                          {busyKey === `verify-${p.id}` ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="size-3.5" />
                          )}{" "}
                          {busyKey === `verify-${p.id}` ? "Verifying..." : "Verify"}
                        </Button>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                          {p.status}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
