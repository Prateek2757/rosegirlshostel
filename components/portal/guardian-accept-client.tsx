"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

export function GuardianAcceptClient({
  token,
  defaultPhone,
}: {
  token: string;
  defaultPhone: string;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(defaultPhone);
  const [address, setAddress] = useState("");
  const { isBusy, run } = useBusyAction();
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);

  async function handleAccept(e: FormEvent) {
    e.preventDefault();
    await run("accept-guardian", async () => {
      setError(null);
      try {
        const res = await fetch("/api/guardian/accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, phone, address }),
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error ?? "Failed to accept guardian invitation.");
          return;
        }
        setAccepted(true);
        setTimeout(() => {
          router.push("/guardian");
          router.refresh();
        }, 800);
      } catch {
        setError("Network error while verifying invitation.");
      }
    });
  }

  if (accepted) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center text-emerald-800">
        <CheckCircle2 className="mx-auto size-8" />
        <h2 className="mt-3 font-heading text-lg font-bold">Guardian Access Activated</h2>
        <p className="mt-1 text-sm">Redirecting to your Guardian Portal...</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleAccept}
      className="space-y-4 rounded-2xl border border-[#f3c6d5] bg-white p-6 shadow-soft"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-[#FCEBF1] text-[#B80B45]">
          <ShieldCheck className="size-5" />
        </span>
        <div>
          <h2 className="font-heading text-lg font-semibold">Accept Guardian Access</h2>
          <p className="text-xs text-muted-foreground">
            Confirm your contact details to activate scoped access to your linked resident.
          </p>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div>
        <Label htmlFor="g-phone">Verified Phone Number</Label>
        <Input
          id="g-phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+97798XXXXXXXX"
          required
          className="mt-1.5"
        />
      </div>

      <div>
        <Label htmlFor="g-address">Address (Optional)</Label>
        <Input
          id="g-address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="City / District"
          className="mt-1.5"
        />
      </div>

      <Button
        type="submit"
        disabled={isBusy}
        className="w-full bg-[#B80B45] text-white hover:bg-[#990838]"
      >
        {isBusy && <Loader2 className="size-4 animate-spin" />}
        {isBusy ? "Verifying..." : "Verify & Link Guardian Account"}
      </Button>
    </form>
  );
}

