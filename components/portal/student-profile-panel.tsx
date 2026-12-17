"use client";

import { useState, type FormEvent } from "react";
import { Copy, Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type StudentProfileData = {
  legalName: string;
  phone: string | null;
  address: string | null;
  dietary: string | null;
  studentGuardians: {
    id: string;
    relationship: string;
    billing: boolean;
    leave: boolean;
    notices: boolean;
    status: string;
    guardian: { name: string; phone: string };
  }[];
};

export function StudentProfilePanel() {
  const { data, loading, error, setError, reload: load } = useApiData<{
    student: StudentProfileData;
  }>("/api/me/profile");
  const student = data?.student ?? null;
  const { busyKey, isBusy, run } = useBusyAction();
  const [notice, setNotice] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  const [phoneInput, setPhoneInput] = useState<string | null>(null);
  const [addressInput, setAddressInput] = useState<string | null>(null);
  const [dietaryInput, setDietaryInput] = useState<string | null>(null);

  const phone = phoneInput ?? student?.phone ?? "";
  const address = addressInput ?? student?.address ?? "";
  const dietary = dietaryInput ?? student?.dietary ?? "";

  const [gRel, setGRel] = useState("Mother");
  const [gContact, setGContact] = useState("");

  async function saveContact(e: FormEvent) {
    e.preventDefault();
    await run("save-contact", async () => {
      setError(null);
      setNotice(null);
      const res = await fetch("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UPDATE_CONTACT", phone, address, dietary }),
      });
      if (!res.ok) {
        const j = await res.json();
        setError(j.error ?? "Update failed");
        return;
      }
      setNotice("Contact information updated.");
      await load();
    });
  }

  async function inviteGuardian(e: FormEvent) {
    e.preventDefault();
    await run("invite-guardian", async () => {
      setError(null);
      const res = await fetch("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "INVITE_GUARDIAN",
          relationship: gRel,
          invitedContact: gContact,
          billing: true,
          leave: true,
          notices: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to create invite");
        return;
      }
      setInviteLink(`${window.location.origin}${json.invitePath}`);
      setGContact("");
    });
  }

  async function updateConsent(payload: Record<string, unknown>, actionKey: string) {
    await run(actionKey, async () => {
      setError(null);
      const res = await fetch("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UPDATE_GUARDIAN_CONSENT", ...payload }),
      });
      if (!res.ok) {
        const json = await res.json();
        setError(json.error ?? "Failed to update consent");
        return;
      }
      await load();
    });
  }

  if (loading || !student) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading profile...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold md:text-3xl">Profile & Guardian Consent</h1>
        <p className="text-sm text-muted-foreground">
          Update your contact information and control which information your guardians can view.
        </p>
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

      {inviteLink && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Single-Use Guardian Invite Link:</p>
            <p className="truncate">{inviteLink}</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void navigator.clipboard.writeText(inviteLink)}
          >
            <Copy className="size-3.5" /> Copy
          </Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={saveContact}
          className="space-y-3 rounded-2xl border bg-white p-5 shadow-xs"
        >
          <h2 className="font-heading text-base font-bold">My Contact Info</h2>
          <div>
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhoneInput(e.target.value)} required className="mt-1" />
          </div>
          <div>
            <Label>Permanent Address</Label>
            <Input value={address} onChange={(e) => setAddressInput(e.target.value)} required className="mt-1" />
          </div>
          <div>
            <Label>Dietary Preference</Label>
            <Input value={dietary} onChange={(e) => setDietaryInput(e.target.value)} className="mt-1" />
          </div>
          <Button type="submit" disabled={isBusy} className="bg-[#B80B45] text-white hover:bg-[#990838]">
            {busyKey === "save-contact" && <Loader2 className="size-4 animate-spin" />}
            {busyKey === "save-contact" ? "Saving..." : "Save Contact Details"}
          </Button>
        </form>

        <div className="space-y-4 rounded-2xl border bg-white p-5 shadow-xs">
          <h2 className="font-heading text-base font-bold">Guardian Access & Consent</h2>
          <form onSubmit={inviteGuardian} className="grid grid-cols-3 gap-2">
            <Input
              placeholder="Relationship"
              value={gRel}
              onChange={(e) => setGRel(e.target.value)}
              required
              className="h-9 text-xs"
            />
            <Input
              placeholder="Phone or email"
              value={gContact}
              onChange={(e) => setGContact(e.target.value)}
              required
              className="h-9 text-xs"
            />
            <Button type="submit" size="sm" variant="outline" disabled={isBusy}>
              {busyKey === "invite-guardian" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <UserPlus className="size-3.5" />
              )}
              {busyKey === "invite-guardian" ? "Inviting..." : "Invite"}
            </Button>
          </form>

          <div className="space-y-2 text-xs">
            {student.studentGuardians.length === 0 ? (
              <p className="text-muted-foreground">No guardians linked yet.</p>
            ) : (
              student.studentGuardians.map((link) => (
                <div key={link.id} className="rounded-xl border p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      <ShieldCheck className="mr-1 inline size-3.5 text-[#B80B45]" />
                      {link.guardian.name} ({link.relationship})
                    </span>
                    <span>{link.status}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3">
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={link.billing}
                        disabled={isBusy}
                        onChange={(e) =>
                          void updateConsent(
                            { linkId: link.id, billing: e.target.checked },
                            `consent-${link.id}-billing`,
                          )
                        }
                      />
                      Billing access
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={link.leave}
                        disabled={isBusy}
                        onChange={(e) =>
                          void updateConsent(
                            { linkId: link.id, leave: e.target.checked },
                            `consent-${link.id}-leave`,
                          )
                        }
                      />
                      Leave updates
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={link.notices}
                        disabled={isBusy}
                        onChange={(e) =>
                          void updateConsent(
                            { linkId: link.id, notices: e.target.checked },
                            `consent-${link.id}-notices`,
                          )
                        }
                      />
                      Notices
                    </label>
                    {link.status === "ACTIVE" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void updateConsent({ linkId: link.id, revoke: true }, `revoke-${link.id}`)
                        }
                        className="ml-auto text-destructive hover:underline disabled:opacity-50"
                      >
                        {busyKey === `revoke-${link.id}` ? "Withdrawing..." : "Withdraw Access"}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
