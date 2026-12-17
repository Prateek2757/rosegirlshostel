"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  MailCheck,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type FreeBed = {
  id: string;
  label: string;
  room: { roomNo: string; type: string };
};

type StudentRecord = {
  id: string;
  legalName: string;
  phone: string | null;
  address: string | null;
  institution: string | null;
  course: string | null;
  year: string | null;
  dietary: string | null;
  status: string;
  profile: {
    id: string;
    email: string | null;
    status: string;
    mustChangePassword: boolean;
    emailVerified: boolean;
  } | null;
  emergencyContacts: { id: string; name: string; relationship: string; phone: string }[];
  studentGuardians: {
    id: string;
    relationship: string;
    billing: boolean;
    leave: boolean;
    notices: boolean;
    status: string;
    guardian: {
      name: string;
      phone: string;
      email: string | null;
      address: string | null;
      profile: {
        id: string;
        email: string | null;
        mustChangePassword: boolean;
        emailVerified: boolean;
      } | null;
    };
  }[];
  admissions: {
    id: string;
    status: string;
    agreedFee: string;
    bedAllocations: { bed: { label: string; room: { roomNo: string } } }[];
    roomChangeRequests: { id: string; preferredType: string | null; reason: string; status: string }[];
    checkoutRequests: { id: string; requestedDate: string; reason: string | null; status: string }[];
  }[];
};

type CreatedCredentialSummary = {
  studentEmail?: string;
  studentTempPassword?: string;
  studentVerificationSent?: boolean;
  studentVerificationError?: string | null;
  guardianEmail?: string | null;
  guardianTempPassword?: string | null;
  guardianVerificationSent?: boolean;
  guardianVerificationError?: string | null;
  note: string;
};

function makeTempPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let s = "Rose";
  for (let i = 0; i < 6; i++) {
    s += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${s}7`;
}

export function ResidentsManager({ initialOpenAdd = false }: { initialOpenAdd?: boolean }) {
  const { data, loading, error, setError, reload: load } = useApiData<{
    students: StudentRecord[];
    freeBeds: FreeBed[];
  }>("/api/admin/residents");

  const students = data?.students ?? [];
  const freeBeds = data?.freeBeds ?? [];

  const [showAddStudent, setShowAddStudent] = useState(initialOpenAdd);
  const { busyKey, isBusy, run } = useBusyAction();
  const submitting = busyKey === "create-student";
  const [credBanner, setCredBanner] = useState<CreatedCredentialSummary | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  // Student Admission + Account fields
  const [legalName, setLegalName] = useState("");
  const [email, setEmail] = useState("");
  const [tempPassword, setTempPassword] = useState(() => makeTempPassword());
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [address, setAddress] = useState("");
  const [institution, setInstitution] = useState("");
  const [course, setCourse] = useState("");
  const [year, setYear] = useState("");
  const [dietary, setDietary] = useState("");
  const [emergencyNotes, setEmergencyNotes] = useState("");
  const [preferredRoom, setPreferredRoom] = useState("DOUBLE");
  const [bedId, setBedId] = useState("");
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [agreedFee, setAgreedFee] = useState("15500");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyRelationship, setEmergencyRelationship] = useState("Parent");
  const [emergencyPhone, setEmergencyPhone] = useState("");

  // Manual Parent / Guardian fields
  const [createGuardian, setCreateGuardian] = useState(true);
  const [guardianName, setGuardianName] = useState("");
  const [guardianRelationship, setGuardianRelationship] = useState("Mother");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [guardianAddress, setGuardianAddress] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [guardianTempPassword, setGuardianTempPassword] = useState(() => makeTempPassword());
  const [guardianBilling, setGuardianBilling] = useState(true);
  const [guardianLeave, setGuardianLeave] = useState(true);
  const [guardianNotices, setGuardianNotices] = useState(true);

  // Per-student inline provisioning state
  const [openGuardianFor, setOpenGuardianFor] = useState<string | null>(null);
  const [gName, setGName] = useState("");
  const [gRel, setGRel] = useState("Parent");
  const [gPhone, setGPhone] = useState("");
  const [gAddress, setGAddress] = useState("");
  const [gEmail, setGEmail] = useState("");
  const [gPass, setGPass] = useState(() => makeTempPassword());

  const [openLoginFor, setOpenLoginFor] = useState<string | null>(null);
  const [sLoginEmail, setSLoginEmail] = useState("");
  const [sLoginPass, setSLoginPass] = useState(() => makeTempPassword());

  async function handleCreateStudentWithAccounts(e: FormEvent) {
    e.preventDefault();
    await run("create-student", async () => {
      setError(null);
      setInfoNotice(null);
      setCredBanner(null);

      const res = await fetch("/api/admin/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_STUDENT_WITH_ACCOUNT",
          legalName,
          email,
          temporaryPassword: tempPassword,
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
          agreedFee: Number(agreedFee),
          bedId: bedId || "",
          emergencyName,
          emergencyRelationship,
          emergencyPhone,
          createGuardian,
          guardianName,
          guardianRelationship,
          guardianPhone,
          guardianAddress,
          guardianEmail,
          guardianTemporaryPassword: guardianTempPassword,
          guardianBilling,
          guardianLeave,
          guardianNotices,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not create student and accounts.");
        return;
      }

      setCredBanner({
        studentEmail: json.studentEmail,
        studentTempPassword: tempPassword,
        studentVerificationSent: json.studentVerificationSent,
        studentVerificationError: json.studentVerificationError,
        guardianEmail: json.guardianEmail,
        guardianTempPassword: createGuardian ? guardianTempPassword : null,
        guardianVerificationSent: json.guardianVerificationSent,
        guardianVerificationError: json.guardianVerificationError,
        note: "Students and parents must verify their email (via verification link or OTP code) and then set a new password before entering their portal.",
      });

      setShowAddStudent(false);
      setLegalName("");
      setEmail("");
      setTempPassword(makeTempPassword());
      setPhone("");
      setDob("");
      setAddress("");
      setInstitution("");
      setCourse("");
      setYear("");
      setDietary("");
      setEmergencyNotes("");
      setBedId("");
      setEmergencyName("");
      setEmergencyPhone("");
      setGuardianName("");
      setGuardianPhone("");
      setGuardianAddress("");
      setGuardianEmail("");
      setGuardianTempPassword(makeTempPassword());
      await load();
    });
  }

  async function handleProvisionStudentLogin(e: FormEvent, studentId: string) {
    e.preventDefault();
    await run(`provision-student-${studentId}`, async () => {
      setError(null);
      const res = await fetch("/api/admin/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PROVISION_STUDENT_LOGIN",
          studentId,
          email: sLoginEmail,
          temporaryPassword: sLoginPass,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to create student login.");
        return;
      }
      setCredBanner({
        studentEmail: sLoginEmail,
        studentTempPassword: sLoginPass,
        studentVerificationSent: json.verificationSent,
        studentVerificationError: json.verificationError,
        note: "Student must verify their email (OTP or link) and change their temporary password on first login.",
      });
      setOpenLoginFor(null);
      setSLoginEmail("");
      setSLoginPass(makeTempPassword());
      await load();
    });
  }

  async function handleCreateGuardianAccount(e: FormEvent, studentId: string) {
    e.preventDefault();
    await run(`create-guardian-${studentId}`, async () => {
      setError(null);
      const res = await fetch("/api/admin/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_GUARDIAN_ACCOUNT",
          studentId,
          name: gName,
          relationship: gRel,
          phone: gPhone,
          address: gAddress,
          email: gEmail,
          temporaryPassword: gPass,
          billing: true,
          leave: true,
          notices: true,
          isFeePayer: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to create parent/guardian account.");
        return;
      }
      setCredBanner({
        guardianEmail: gEmail,
        guardianTempPassword: gPass,
        guardianVerificationSent: json.verificationSent,
        guardianVerificationError: json.verificationError,
        note: "Parent/Guardian must verify their email (OTP or link) and set a new password on first login.",
      });
      setOpenGuardianFor(null);
      setGName("");
      setGPhone("");
      setGAddress("");
      setGEmail("");
      setGPass(makeTempPassword());
      await load();
    });
  }

  async function handleResendVerification(targetEmail: string) {
    await run(`resend-${targetEmail}`, async () => {
      setError(null);
      setInfoNotice(null);
      const res = await fetch("/api/admin/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESEND_VERIFICATION", email: targetEmail }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not resend verification email.");
        return;
      }
      setInfoNotice(`Verification OTP & link resent to ${targetEmail}.`);
    });
  }

  async function handleResetTempPassword(profileId: string, label: string) {
    const newPass = makeTempPassword();
    const entered = window.prompt(
      `Enter a new temporary password (6+ chars) for ${label}:`,
      newPass,
    );
    if (!entered || entered.length < 6) return;

    await run(`reset-pw-${profileId}`, async () => {
      setError(null);
      const res = await fetch("/api/admin/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESET_TEMP_PASSWORD",
          profileId,
          temporaryPassword: entered,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to reset temporary password.");
        return;
      }
      setCredBanner({
        studentEmail: json.email,
        studentTempPassword: entered,
        note: `Temporary password reset for ${label}. They will be forced to change it on next login.`,
      });
      await load();
    });
  }

  async function patchResident(key: string, payload: Record<string, unknown>) {
    await run(key, async () => {
      const res = await fetch("/api/admin/residents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Update failed");
      await load();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">
            Students & Parents Admission
          </h1>
          <p className="text-sm text-muted-foreground">
            Admit students with full details and manually add parents/guardians. Verification OTPs
            and links are emailed so both must verify email and change password before entering
            their portal.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={loading || isBusy} onClick={() => void load()}>
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setShowAddStudent((v) => !v)}
            className="bg-[#B80B45] text-white hover:bg-[#990838]"
          >
            <Plus className="size-4" /> Add Student & Parent
          </Button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {infoNotice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {infoNotice}
        </p>
      )}

      {credBanner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700" />
            <div className="space-y-1.5">
              <p className="font-bold">Student & Parent Accounts Created</p>
              {credBanner.studentEmail && (
                <p className="text-xs">
                  <strong>Student Email:</strong> {credBanner.studentEmail} ·{" "}
                  <strong>Temp Password:</strong>{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono">
                    {credBanner.studentTempPassword}
                  </code>{" "}
                  ·{" "}
                  {credBanner.studentVerificationSent === undefined ? null : credBanner.studentVerificationSent ? (
                    <span className="font-semibold text-emerald-700">
                      (Verification OTP & link emailed)
                    </span>
                  ) : (
                    <span className="font-semibold text-amber-700">
                      (Email notice: {credBanner.studentVerificationError ?? "Click Resend Verify Email"})
                    </span>
                  )}
                </p>
              )}
              {credBanner.guardianEmail && (
                <p className="text-xs">
                  <strong>Parent/Guardian Email:</strong> {credBanner.guardianEmail} ·{" "}
                  <strong>Temp Password:</strong>{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono">
                    {credBanner.guardianTempPassword}
                  </code>{" "}
                  ·{" "}
                  {credBanner.guardianVerificationSent ? (
                    <span className="font-semibold text-emerald-700">
                      (Verification OTP & link emailed)
                    </span>
                  ) : (
                    <span className="font-semibold text-amber-700">
                      (Email notice: {credBanner.guardianVerificationError ?? "Click Resend Verify Email"})
                    </span>
                  )}
                </p>
              )}
              <p className="text-xs text-emerald-800">{credBanner.note}</p>
            </div>
          </div>
        </div>
      )}

      {showAddStudent && (
        <form
          onSubmit={handleCreateStudentWithAccounts}
          className="space-y-6 rounded-2xl border border-[#f3c6d5] bg-white p-6 shadow-xs"
        >
          <div>
            <h2 className="font-heading text-lg font-bold">
              Student Admission Form & Portal Account
            </h2>
            <p className="text-xs text-muted-foreground">
              Collect full admission details, allocate a bed, and send email verification + OTP.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label>Legal Full Name *</Label>
              <Input value={legalName} onChange={(e) => setLegalName(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Student Email (Verification Required) *</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Temporary Password *</Label>
              <div className="mt-1 flex gap-1.5">
                <Input value={tempPassword} onChange={(e) => setTempPassword(e.target.value)} required />
                <Button type="button" variant="outline" size="sm" onClick={() => setTempPassword(makeTempPassword())}>
                  Gen
                </Button>
              </div>
            </div>
            <div>
              <Label>Mobile Number (Nepal +977) *</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" required className="mt-1" />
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
              <Label>Permanent Address (District, Municipality, Ward, Street) *</Label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. Pokhara-8, Kaski, Gandaki" required className="mt-1" />
            </div>
            <div>
              <Label>Dietary Preference</Label>
              <Input value={dietary} onChange={(e) => setDietary(e.target.value)} placeholder="Veg / Non-veg" className="mt-1" />
            </div>
            <div>
              <Label>College / Institution / Workplace *</Label>
              <Input value={institution} onChange={(e) => setInstitution(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Course / Faculty</Label>
              <Input value={course} onChange={(e) => setCourse(e.target.value)} placeholder="e.g. MBBS / BBA" className="mt-1" />
            </div>
            <div>
              <Label>Academic Year / Level</Label>
              <Input value={year} onChange={(e) => setYear(e.target.value)} placeholder="e.g. 2nd Year" className="mt-1" />
            </div>
            <div>
              <Label>Room Type</Label>
              <select
                value={preferredRoom}
                onChange={(e) => setPreferredRoom(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="SINGLE">Single</option>
                <option value="DOUBLE">Double</option>
                <option value="TRIPLE">Triple</option>
                <option value="QUAD">Quad</option>
              </select>
            </div>
            <div>
              <Label>Assign Bed (Optional)</Label>
              <select
                value={bedId}
                onChange={(e) => setBedId(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="">Allocate later</option>
                {freeBeds.map((b) => (
                  <option key={b.id} value={b.id}>
                    Room {b.room.roomNo} · {b.label} ({b.room.type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Agreed Monthly Fee (NPR) *</Label>
              <Input type="number" value={agreedFee} onChange={(e) => setAgreedFee(e.target.value)} required className="mt-1" />
            </div>
            <div className="sm:col-span-3">
              <Label>Allergies / Medical / Special Notes (Restricted)</Label>
              <Textarea rows={2} value={emergencyNotes} onChange={(e) => setEmergencyNotes(e.target.value)} className="mt-1" />
            </div>
          </div>

          <div className="grid gap-4 border-t pt-4 sm:grid-cols-3">
            <div>
              <Label>Emergency Contact Name *</Label>
              <Input value={emergencyName} onChange={(e) => setEmergencyName(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Emergency Relationship *</Label>
              <Input value={emergencyRelationship} onChange={(e) => setEmergencyRelationship(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label>Emergency Phone *</Label>
              <Input value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} required className="mt-1" />
            </div>
          </div>

          <div className="border-t pt-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <input
                type="checkbox"
                checked={createGuardian}
                onChange={(e) => setCreateGuardian(e.target.checked)}
                className="size-4 accent-[#B80B45]"
              />
              Add Parent / Guardian Manually (with Email Verification & Portal Access)
            </label>

            {createGuardian && (
              <div className="mt-4 grid gap-4 rounded-xl bg-[#FFFDF8] p-4 ring-1 ring-[#f3c6d5] sm:grid-cols-3">
                <div>
                  <Label>Parent / Guardian Name *</Label>
                  <Input value={guardianName} onChange={(e) => setGuardianName(e.target.value)} required className="mt-1" />
                </div>
                <div>
                  <Label>Relationship *</Label>
                  <Input value={guardianRelationship} onChange={(e) => setGuardianRelationship(e.target.value)} required className="mt-1" />
                </div>
                <div>
                  <Label>Parent Phone *</Label>
                  <Input value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} placeholder="98XXXXXXXX" required className="mt-1" />
                </div>
                <div>
                  <Label>Parent Email (Verification Required) *</Label>
                  <Input type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} required className="mt-1" />
                </div>
                <div>
                  <Label>Parent Temp Password *</Label>
                  <div className="mt-1 flex gap-1.5">
                    <Input value={guardianTempPassword} onChange={(e) => setGuardianTempPassword(e.target.value)} required />
                    <Button type="button" variant="outline" size="sm" onClick={() => setGuardianTempPassword(makeTempPassword())}>
                      Gen
                    </Button>
                  </div>
                </div>
                <div>
                  <Label>Parent Address</Label>
                  <Input value={guardianAddress} onChange={(e) => setGuardianAddress(e.target.value)} className="mt-1" />
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs sm:col-span-3">
                  <span className="font-semibold text-muted-foreground">Portal Scopes:</span>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={guardianBilling} onChange={(e) => setGuardianBilling(e.target.checked)} />
                    Billing & Receipts
                  </label>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={guardianLeave} onChange={(e) => setGuardianLeave(e.target.checked)} />
                    Leave Updates
                  </label>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={guardianNotices} onChange={(e) => setGuardianNotices(e.target.checked)} />
                    Menu & Notices
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={submitting}
              className="bg-[#B80B45] text-white hover:bg-[#990838]"
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Admit Student & Send Verification Email(s)
            </Button>
            <Button type="button" variant="outline" onClick={() => setShowAddStudent(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading residents...
        </div>
      ) : students.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-muted-foreground">
          No students admitted yet. Click <strong>Add Student & Parent</strong> to admit a student
          and send verification OTPs.
        </div>
      ) : (
        <div className="space-y-4">
          {students.map((st) => {
            const activeAdm = st.admissions[0];
            const bed = activeAdm?.bedAllocations[0]?.bed;
            return (
              <div
                key={st.id}
                className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-base font-bold">{st.legalName}</h3>
                      <span className="rounded-full bg-[#FCEBF1] px-2.5 py-0.5 text-[11px] font-semibold text-[#7a1640]">
                        {st.status}
                      </span>
                      {st.profile ? (
                        <>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              st.profile.emailVerified
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            <MailCheck className="size-3" />
                            {st.profile.emailVerified ? "Email Verified" : "Email Unverified (OTP/Link)"}
                          </span>
                          {st.profile.mustChangePassword && (
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                              Temp PW Pending
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px]">
                          No student login
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {st.phone ?? "No phone"} · {st.profile?.email ?? "No login email"} ·{" "}
                      {st.institution ?? "N/A"}
                      {st.course ? ` (${st.course}${st.year ? `, ${st.year}` : ""})` : ""} ·{" "}
                      {bed ? `Room ${bed.room.roomNo} / ${bed.label}` : "No bed allocated"}
                    </p>
                    {st.address && (
                      <p className="mt-0.5 text-xs text-muted-foreground">Address: {st.address}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {st.profile && !st.profile.emailVerified && st.profile.email && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => void handleResendVerification(st.profile!.email!)}
                      >
                        {busyKey === `resend-${st.profile.email}` ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Send className="size-3.5" />
                        )}{" "}
                        {busyKey === `resend-${st.profile.email}` ? "Sending..." : "Resend Verify Email"}
                      </Button>
                    )}
                    {st.profile ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => void handleResetTempPassword(st.profile!.id, st.legalName)}
                      >
                        {busyKey === `reset-pw-${st.profile.id}` ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <KeyRound className="size-3.5" />
                        )}{" "}
                        {busyKey === `reset-pw-${st.profile.id}` ? "Resetting..." : "Reset Password"}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          setOpenLoginFor((prev) => (prev === st.id ? null : st.id))
                        }
                      >
                        <UserPlus className="size-3.5" /> Create Student Login
                      </Button>
                    )}

                    {activeAdm && activeAdm.status === "ACTIVE" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          void patchResident(`checkout-${activeAdm.id}`, {
                            action: "CHECKOUT_ADMISSION",
                            admissionId: activeAdm.id,
                            leavingDate: new Date().toISOString().slice(0, 10),
                          })
                        }
                      >
                        {busyKey === `checkout-${activeAdm.id}` ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" /> Processing...
                          </>
                        ) : (
                          "Complete Checkout"
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {openLoginFor === st.id && (
                  <form
                    onSubmit={(e) => void handleProvisionStudentLogin(e, st.id)}
                    className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border bg-muted/30 p-3"
                  >
                    <div className="min-w-48 flex-1">
                      <Label className="text-xs">Student Login Email</Label>
                      <Input
                        type="email"
                        value={sLoginEmail}
                        onChange={(e) => setSLoginEmail(e.target.value)}
                        required
                        className="mt-1 h-8 text-xs"
                      />
                    </div>
                    <div className="w-44">
                      <Label className="text-xs">Temporary Password</Label>
                      <Input
                        value={sLoginPass}
                        onChange={(e) => setSLoginPass(e.target.value)}
                        required
                        className="mt-1 h-8 text-xs"
                      />
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isBusy}
                      className="h-8 bg-[#B80B45] text-xs text-white"
                    >
                      {busyKey === `provision-student-${st.id}` ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" /> Saving...
                        </>
                      ) : (
                        "Save & Send Verify Email"
                      )}
                    </Button>
                  </form>
                )}

                <div className="mt-4 grid gap-4 border-t pt-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Parents / Guardians (Manual Entry)
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-[#B80B45]"
                        onClick={() =>
                          setOpenGuardianFor((prev) => (prev === st.id ? null : st.id))
                        }
                      >
                        <UserPlus className="size-3.5" /> Add Parent Manually
                      </Button>
                    </div>

                    {st.studentGuardians.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No parents/guardians added yet.</p>
                    ) : (
                      st.studentGuardians.map((link) => {
                        const gp = link.guardian.profile;
                        return (
                          <div
                            key={link.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold">
                                <ShieldCheck className="mr-1 inline size-3.5 text-[#B80B45]" />
                                {link.guardian.name} ({link.relationship})
                              </p>
                              <p className="text-muted-foreground">
                                {gp?.email ?? link.guardian.email ?? link.guardian.phone} ·{" "}
                                {gp?.emailVerified ? "Email Verified" : "Email Unverified"}
                                {gp?.mustChangePassword ? " · Temp PW Pending" : ""}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  disabled={isBusy}
                                  checked={link.billing}
                                  onChange={(e) =>
                                    void patchResident(`link-billing-${link.id}`, {
                                      action: "UPDATE_GUARDIAN_LINK",
                                      linkId: link.id,
                                      billing: e.target.checked,
                                    })
                                  }
                                />
                                Billing
                              </label>
                              <label className="flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  disabled={isBusy}
                                  checked={link.leave}
                                  onChange={(e) =>
                                    void patchResident(`link-leave-${link.id}`, {
                                      action: "UPDATE_GUARDIAN_LINK",
                                      linkId: link.id,
                                      leave: e.target.checked,
                                    })
                                  }
                                />
                                Leave
                              </label>
                              {gp && !gp.emailVerified && gp.email && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleResendVerification(gp.email!)}
                                  className="rounded border px-2 py-0.5 text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                                >
                                  {busyKey === `resend-${gp.email}` ? "Sending..." : "Resend Verify"}
                                </button>
                              )}
                              {gp && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleResetTempPassword(gp.id, link.guardian.name)
                                  }
                                  className="rounded border px-2 py-0.5 hover:bg-muted disabled:opacity-50"
                                >
                                  {busyKey === `reset-pw-${gp.id}` ? "Resetting..." : "Reset PW"}
                                </button>
                              )}
                              {link.status === "ACTIVE" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void patchResident(`revoke-${link.id}`, {
                                      action: "UPDATE_GUARDIAN_LINK",
                                      linkId: link.id,
                                      revoke: true,
                                    })
                                  }
                                  className="rounded border px-2 py-0.5 text-destructive disabled:opacity-50"
                                >
                                  {busyKey === `revoke-${link.id}` ? "..." : "Revoke"}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}

                    {openGuardianFor === st.id && (
                      <form
                        onSubmit={(e) => void handleCreateGuardianAccount(e, st.id)}
                        className="grid gap-2 rounded-xl border bg-muted/30 p-3 sm:grid-cols-2"
                      >
                        <Input
                          placeholder="Parent Name *"
                          value={gName}
                          onChange={(e) => setGName(e.target.value)}
                          required
                          className="h-8 text-xs"
                        />
                        <Input
                          placeholder="Relationship (Mother/Father) *"
                          value={gRel}
                          onChange={(e) => setGRel(e.target.value)}
                          required
                          className="h-8 text-xs"
                        />
                        <Input
                          placeholder="Phone *"
                          value={gPhone}
                          onChange={(e) => setGPhone(e.target.value)}
                          required
                          className="h-8 text-xs"
                        />
                        <Input
                          placeholder="Address (Optional)"
                          value={gAddress}
                          onChange={(e) => setGAddress(e.target.value)}
                          className="h-8 text-xs"
                        />
                        <Input
                          type="email"
                          placeholder="Parent Email (Verification Required) *"
                          value={gEmail}
                          onChange={(e) => setGEmail(e.target.value)}
                          required
                          className="h-8 text-xs"
                        />
                        <Input
                          placeholder="Temp Password *"
                          value={gPass}
                          onChange={(e) => setGPass(e.target.value)}
                          required
                          className="h-8 text-xs"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          disabled={isBusy}
                          className="h-8 bg-[#B80B45] text-xs text-white sm:col-span-2"
                        >
                          {busyKey === `create-guardian-${st.id}` ? (
                            <>
                              <Loader2 className="size-3.5 animate-spin" /> Creating...
                            </>
                          ) : (
                            "Add Parent & Send Verification Email"
                          )}
                        </Button>
                      </form>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Resident Requests
                    </p>
                    {activeAdm?.roomChangeRequests.map((rc) => (
                      <div
                        key={rc.id}
                        className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                      >
                        <span>
                          Room change ({rc.preferredType ?? "Any"}): {rc.reason}
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void patchResident(`rc-app-${rc.id}`, {
                                action: "DECIDE_ROOM_CHANGE",
                                requestId: rc.id,
                                status: "APPROVED",
                              })
                            }
                            className="rounded border px-2 py-0.5 text-emerald-700 disabled:opacity-50"
                          >
                            {busyKey === `rc-app-${rc.id}` ? "..." : "Approve"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void patchResident(`rc-rej-${rc.id}`, {
                                action: "DECIDE_ROOM_CHANGE",
                                requestId: rc.id,
                                status: "REJECTED",
                              })
                            }
                            className="rounded border px-2 py-0.5 text-destructive disabled:opacity-50"
                          >
                            {busyKey === `rc-rej-${rc.id}` ? "..." : "Reject"}
                          </button>
                        </div>
                      </div>
                    ))}
                    {activeAdm?.checkoutRequests.map((cr) => (
                      <div
                        key={cr.id}
                        className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                      >
                        <span>
                          Checkout Notice ({cr.requestedDate.slice(0, 10)}): {cr.reason ?? ""}
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void patchResident(`co-app-${cr.id}`, {
                                action: "DECIDE_CHECKOUT_REQUEST",
                                requestId: cr.id,
                                status: "APPROVED",
                              })
                            }
                            className="rounded border px-2 py-0.5 text-emerald-700 disabled:opacity-50"
                          >
                            {busyKey === `co-app-${cr.id}` ? "..." : "Approve"}
                          </button>
                        </div>
                      </div>
                    ))}
                    {(!activeAdm ||
                      (activeAdm.roomChangeRequests.length === 0 &&
                        activeAdm.checkoutRequests.length === 0)) && (
                      <p className="text-xs text-muted-foreground">
                        No pending transfer/checkout requests.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
