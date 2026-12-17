"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Check, Loader2, Plus, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type BedOption = {
  id: string;
  label: string;
  roomNo: string;
  roomType: string;
};

type Admission = {
  id: string;
  status: string;
  preferredRoom: string | null;
  joiningDate: string;
  agreedFee: string;
  policyVersion: string;
  student: {
    id: string;
    legalName: string;
    phone: string | null;
    address: string | null;
    institution: string | null;
    course: string | null;
    year: string | null;
    dob: string | null;
    dietary: string | null;
    emergencyNotes: string | null;
    profile: { email: string | null } | null;
    emergencyContacts: { name: string; relationship: string; phone: string }[];
    studentGuardians: {
      relationship: string;
      guardian: { name: string; phone: string; email: string | null };
    }[];
  };
  bedAllocations: { bed: { label: string; room: { roomNo: string } } }[];
};

function makeTempPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let s = "Rose";
  for (let i = 0; i < 6; i++) {
    s += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${s}7`;
}

export function AdmissionsManager() {
  const {
    data: admData,
    loading: admLoading,
    error,
    setError,
    reload: reloadAdm,
  } = useApiData<{ admissions: Admission[] }>("/api/admin/admissions");
  const {
    data: roomData,
    loading: roomLoading,
    reload: reloadRooms,
  } = useApiData<{
    floors: {
      rooms: {
        roomNo: string;
        type: string;
        beds: {
          id: string;
          label: string;
          enabled: boolean;
          bedAllocations: unknown[];
          bedBlocks: unknown[];
        }[];
      }[];
    }[];
  }>("/api/admin/rooms");

  const admissions = admData?.admissions ?? [];
  const loading = admLoading || roomLoading;

  const availableBeds = useMemo(() => {
    const bedsList: BedOption[] = [];
    for (const floor of roomData?.floors ?? []) {
      for (const room of floor.rooms ?? []) {
        for (const bed of room.beds ?? []) {
          if (
            bed.enabled &&
            (bed.bedAllocations?.length ?? 0) === 0 &&
            (bed.bedBlocks?.length ?? 0) === 0
          ) {
            bedsList.push({
              id: bed.id,
              label: bed.label,
              roomNo: room.roomNo,
              roomType: room.type,
            });
          }
        }
      }
    }
    return bedsList;
  }, [roomData]);

  async function load() {
    await Promise.all([reloadAdm(), reloadRooms()]);
  }

  const [selectedBeds, setSelectedBeds] = useState<Record<string, string>>({});
  const [applicationFees, setApplicationFees] = useState<Record<string, string>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { busyKey, isBusy, run } = useBusyAction();

  const [legalName, setLegalName] = useState("");
  const [email, setEmail] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState(() => makeTempPassword());
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [address, setAddress] = useState("");
  const [institution, setInstitution] = useState("");
  const [course, setCourse] = useState("");
  const [year, setYear] = useState("");
  const [dietary, setDietary] = useState("");
  const [emergencyNotes, setEmergencyNotes] = useState("");
  const [preferredRoom, setPreferredRoom] = useState("DOUBLE");
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [agreedFee, setAgreedFee] = useState("15500");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyRelationship, setEmergencyRelationship] = useState("Parent");
  const [emergencyPhone, setEmergencyPhone] = useState("");

  const [createGuardian, setCreateGuardian] = useState(true);
  const [guardianName, setGuardianName] = useState("");
  const [guardianRelationship, setGuardianRelationship] = useState("Mother");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [guardianAddress, setGuardianAddress] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [guardianTemporaryPassword, setGuardianTemporaryPassword] = useState(() =>
    makeTempPassword(),
  );

  async function handleCreateOffline(e: FormEvent) {
    e.preventDefault();
    await run("create-admission", async () => {
      setError(null);
      setNotice(null);
      const res = await fetch("/api/admin/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legalName,
          email,
          temporaryPassword,
          phone,
          dob,
          address,
          institution,
          course,
          year,
          dietary,
          emergencyNotes,
          preferredRoom,
          joiningDate,
          agreedFee,
          emergencyName,
          emergencyRelationship,
          emergencyPhone,
          createGuardian,
          guardianName,
          guardianRelationship,
          guardianPhone,
          guardianAddress,
          guardianEmail,
          guardianTemporaryPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to create admission");
        return;
      }
      setNotice(
        `Admission created! Student verification email: ${
          json.studentVerificationSent ? "Sent" : json.studentVerificationError ?? "Pending"
        }${
          createGuardian
            ? ` · Parent verification email: ${
                json.guardianVerificationSent ? "Sent" : json.guardianVerificationError ?? "Pending"
              }`
            : ""
        }`,
      );
      setShowAdd(false);
      setLegalName("");
      setEmail("");
      setTemporaryPassword(makeTempPassword());
      setPhone("");
      setDob("");
      setAddress("");
      setInstitution("");
      setCourse("");
      setYear("");
      setDietary("");
      setEmergencyNotes("");
      setEmergencyName("");
      setEmergencyPhone("");
      setGuardianName("");
      setGuardianPhone("");
      setGuardianAddress("");
      setGuardianEmail("");
      setGuardianTemporaryPassword(makeTempPassword());
      await load();
    });
  }

  async function decide(admissionId: string, action: "APPROVE" | "REJECT" | "REVIEW") {
    await run(`decide-${admissionId}-${action}`, async () => {
      setError(null);
      const bedId = selectedBeds[admissionId] || availableBeds[0]?.id;
      if (action === "APPROVE" && !bedId) {
        setError("No available bed selected or free to allocate.");
        return;
      }
      const admission = admissions.find((item) => item.id === admissionId);
      const fee = Number(applicationFees[admissionId] ?? admission?.agreedFee);
      if (action === "APPROVE" && (!Number.isFinite(fee) || fee <= 0)) {
        setError("Confirm a positive monthly fee before approving this application.");
        return;
      }
      const res = await fetch(`/api/admin/admissions/${admissionId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          bedId: action === "APPROVE" ? bedId : undefined,
          agreedFee: action === "APPROVE" ? fee : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to update admission");
        return;
      }
      await load();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">Admissions & Bed Allocation</h1>
          <p className="text-sm text-muted-foreground">
            Review online student applications, confirm monthly fees and allocate beds, or add an admission manually.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={loading || isBusy} onClick={() => void load()}>
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setShowAdd((v) => !v)}
            className="bg-[#B80B45] text-white hover:bg-[#990838]"
          >
            <Plus className="size-4" /> New Admission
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

      {showAdd && (
        <form
          onSubmit={handleCreateOffline}
          className="space-y-5 rounded-2xl border border-[#f3c6d5] bg-white p-6 shadow-xs"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label>Legal Name *</Label>
              <Input value={legalName} onChange={(e) => setLegalName(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Student Login Email (Verify via OTP/Link) *</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Temporary Password *</Label>
              <Input value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Phone *</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Date of Birth</Label>
              <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>Joining Date *</Label>
              <Input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} required className="mt-1" />
            </div>
            <div className="sm:col-span-2">
              <Label>Permanent Address (District, Municipality, Ward) *</Label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Dietary Preference</Label>
              <Input value={dietary} onChange={(e) => setDietary(e.target.value)} placeholder="Veg / Non-veg" className="mt-1" />
            </div>
            <div>
              <Label>Institution / Workplace *</Label>
              <Input value={institution} onChange={(e) => setInstitution(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Course</Label>
              <Input value={course} onChange={(e) => setCourse(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>Year / Level</Label>
              <Input value={year} onChange={(e) => setYear(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>Room Type</Label>
              <select
                value={preferredRoom}
                onChange={(e) => setPreferredRoom(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="SINGLE">SINGLE</option>
                <option value="DOUBLE">DOUBLE</option>
                <option value="TRIPLE">TRIPLE</option>
                <option value="QUAD">QUAD</option>
              </select>
            </div>
            <div>
              <Label>Agreed Monthly Fee (NPR) *</Label>
              <Input type="number" value={agreedFee} onChange={(e) => setAgreedFee(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Emergency Contact Name *</Label>
              <Input value={emergencyName} onChange={(e) => setEmergencyName(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Emergency Relationship & Phone *</Label>
              <div className="mt-1 flex gap-2">
                <Input value={emergencyRelationship} onChange={(e) => setEmergencyRelationship(e.target.value)} required className="w-1/2" />
                <Input value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} placeholder="98..." required className="w-1/2" />
              </div>
            </div>
            <div className="sm:col-span-3">
              <Label>Allergies / Medical Notes</Label>
              <Textarea rows={2} value={emergencyNotes} onChange={(e) => setEmergencyNotes(e.target.value)} className="mt-1" />
            </div>
          </div>

          <div className="border-t pt-4">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={createGuardian}
                onChange={(e) => setCreateGuardian(e.target.checked)}
                className="size-4 accent-[#B80B45]"
              />
              Add Parent / Guardian Manually (with Email Verification & Portal Access)
            </label>
            {createGuardian && (
              <div className="mt-3 grid gap-3 rounded-xl bg-[#FFFDF8] p-4 ring-1 ring-[#f3c6d5] sm:grid-cols-3">
                <Input placeholder="Parent Name *" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} required />
                <Input placeholder="Relationship *" value={guardianRelationship} onChange={(e) => setGuardianRelationship(e.target.value)} required />
                <Input placeholder="Parent Phone *" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} required />
                <Input type="email" placeholder="Parent Email *" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} required />
                <Input placeholder="Parent Temp Password *" value={guardianTemporaryPassword} onChange={(e) => setGuardianTemporaryPassword(e.target.value)} required />
                <Input placeholder="Parent Address" value={guardianAddress} onChange={(e) => setGuardianAddress(e.target.value)} />
              </div>
            )}
          </div>

          <Button type="submit" disabled={isBusy} className="bg-[#B80B45] text-white hover:bg-[#990838]">
            {busyKey === "create-admission" && <Loader2 className="size-4 animate-spin" />}
            {busyKey === "create-admission"
              ? "Creating Admission..."
              : "Create Admission & Send Verification Emails"}
          </Button>
        </form>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading admissions...
        </div>
      ) : admissions.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-muted-foreground">
          No admissions submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {admissions.map((adm) => {
            const currentBed = adm.bedAllocations[0]?.bed;
            const ec = adm.student.emergencyContacts[0];
            const canApprove = ["DRAFT", "SUBMITTED", "REVIEW"].includes(adm.status);
            return (
              <div
                key={adm.id}
                className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading text-base font-bold">
                        {adm.student.legalName}
                      </h3>
                      <span className="rounded-full bg-[#FCEBF1] px-2.5 py-0.5 text-[11px] font-semibold text-[#7a1640]">
                        {adm.status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {adm.student.phone ?? "No phone"} · {adm.student.profile?.email ?? "No email"} ·{" "}
                      {adm.student.institution ?? "N/A"} · {adm.student.address ?? "N/A"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Pref: <strong>{adm.preferredRoom ?? "UNDECIDED"}</strong> · Agreed Fee:{" "}
                      <strong>{Number(adm.agreedFee) > 0 ? `NPR ${adm.agreedFee}` : "To be confirmed"}</strong> · Joining:{" "}
                      {adm.joiningDate.slice(0, 10)}
                    </p>
                    {(adm.student.course || adm.student.year || adm.student.dob) && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Course: {adm.student.course || "N/A"} · Year: {adm.student.year || "N/A"} · DOB: {adm.student.dob?.slice(0, 10) || "N/A"}
                      </p>
                    )}
                    {(adm.student.dietary || adm.student.emergencyNotes) && (
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
                        Dietary: {adm.student.dietary || "None specified"} · Support needs: {adm.student.emergencyNotes || "None specified"}
                      </p>
                    )}
                    {ec && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Emergency: {ec.name} ({ec.relationship}) · {ec.phone}
                      </p>
                    )}
                    {adm.student.studentGuardians.length > 0 && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Parent(s):{" "}
                        {adm.student.studentGuardians
                          .map((sg) => `${sg.guardian.name} (${sg.relationship})`)
                          .join(", ")}
                      </p>
                    )}
                    {currentBed && (
                      <p className="mt-2 inline-flex rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        Allocated Bed: Room {currentBed.room.roomNo} / {currentBed.label}
                      </p>
                    )}
                  </div>

                  {canApprove && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        type="number"
                        min="0.01"
                        step="0.01"
                        aria-label={`Agreed monthly fee in NPR for ${adm.student.legalName}`}
                        placeholder="Monthly fee (NPR)"
                        value={applicationFees[adm.id] ?? (Number(adm.agreedFee) > 0 ? adm.agreedFee : "")}
                        onChange={(e) => setApplicationFees((prev) => ({ ...prev, [adm.id]: e.target.value }))}
                        disabled={isBusy}
                        className="h-9 w-40 text-xs"
                      />
                      <select
                        aria-label="Select bed for allocation"
                        value={selectedBeds[adm.id] ?? availableBeds[0]?.id ?? ""}
                        onChange={(e) =>
                          setSelectedBeds((prev) => ({ ...prev, [adm.id]: e.target.value }))
                        }
                        className="h-9 rounded-lg border border-input bg-background px-3 text-xs"
                      >
                        {availableBeds.length === 0 ? (
                          <option value="">No free beds</option>
                        ) : (
                          availableBeds.map((b) => (
                            <option key={b.id} value={b.id}>
                              Room {b.roomNo} · {b.label} ({b.roomType})
                            </option>
                          ))
                        )}
                      </select>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void decide(adm.id, "APPROVE")}
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        {busyKey === `decide-${adm.id}-APPROVE` ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Check className="size-3.5" />
                        )}{" "}
                        {busyKey === `decide-${adm.id}-APPROVE`
                          ? "Allocating..."
                          : "Approve & Allocate"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => void decide(adm.id, "REJECT")}
                        className="text-destructive"
                      >
                        {busyKey === `decide-${adm.id}-REJECT` ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <X className="size-3.5" />
                        )}{" "}
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
