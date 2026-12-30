import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { adminApi, type AdminRole, type StaffMember } from "./adminApi";

export const ROLE_META: Record<AdminRole, { label: string; badgeClass: string; summary: string }> = {
  admin: {
    label: "Admin",
    badgeClass: "bg-[#0D3B2C] text-white",
    summary: "সম্পূর্ণ অ্যাক্সেস: স্টাফ ব্যবস্থাপনা, ব্যাকআপ/রিস্টোরসহ সকল মডিউল",
  },
  manager: {
    label: "Manager",
    badgeClass: "bg-emerald-100 text-emerald-900",
    summary: "পণ্য, ক্যাটাগরি, অর্ডার, কুপন, CMS, মিডিয়া এবং ইনবক্স/রিভিউ",
  },
  moderator: {
    label: "Moderator",
    badgeClass: "bg-sky-100 text-sky-900",
    summary: "ড্যাশবোর্ড, ইনবক্স/কাস্টমার বার্তা, রিভিউ মডারেশন ও মিডিয়া",
  },
  cashier: {
    label: "Cashier",
    badgeClass: "bg-amber-100 text-amber-900",
    summary: "ড্যাশবোর্ড, অর্ডার ও কুরিয়ার আপডেট, চালানপত্র প্রিন্ট, কুপন দেখা",
  },
};

const ROLE_OPTIONS: AdminRole[] = ["admin", "manager", "moderator", "cashier"];

export function AdminStaffTab({
  currentUserId,
  onProfileUpdated,
}: {
  currentUserId: number;
  onProfileUpdated?: () => Promise<void>;
}) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);

  const [newFullName, setNewFullName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newRole, setNewRole] = useState<AdminRole>("manager");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editRole, setEditRole] = useState<AdminRole>("manager");
  const [editPassword, setEditPassword] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadStaff = async () => {
    setLoading(true);
    try {
      setStaff(await adminApi.getStaff());
    } catch (err: any) {
      toast.error(err.message || "স্টাফ তালিকা লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStaff();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullName = newFullName.trim();
    const username = newUsername.trim().toLowerCase();
    if (!fullName || !username) {
      toast.error("সঠিক নাম ও ইউজারনেম লিখুন");
      return;
    }
    setCreating(true);
    try {
      await adminApi.createStaff({
        fullName,
        username,
        role: newRole,
        password: newPassword,
      });
      setNewFullName("");
      setNewUsername("");
      setNewPassword("");
      setNewRole("manager");
      toast.success("নতুন স্টাফ অ্যাকাউন্ট তৈরি হয়েছে!");
      await loadStaff();
    } catch (err: any) {
      toast.error(err.message || "স্টাফ তৈরি করা যায়নি");
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (member: StaffMember) => {
    setEditing(member);
    setEditFullName(member.fullName);
    setEditRole(member.role);
    setEditPassword("");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const fullName = editFullName.trim();
    if (!fullName) {
      toast.error("পূর্ণ নাম খালি রাখা যাবে না");
      return;
    }
    setSavingEdit(true);
    try {
      const updatedId = editing.id;
      await adminApi.updateStaff(updatedId, {
        fullName,
        role: editRole,
        ...(editPassword ? { password: editPassword } : {}),
      });
      setEditing(null);
      toast.success("স্টাফ তথ্য আপডেট হয়েছে!");
      await loadStaff();
      if (updatedId === currentUserId && onProfileUpdated) {
        await onProfileUpdated();
      }
    } catch (err: any) {
      toast.error(err.message || "আপডেট ব্যর্থ হয়েছে");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (member: StaffMember) => {
    try {
      await adminApi.updateStaff(member.id, { active: !member.active });
      toast.success(member.active ? `${member.fullName} নিষ্ক্রিয় করা হয়েছে` : `${member.fullName} সক্রিয় করা হয়েছে`);
      await loadStaff();
    } catch (err: any) {
      toast.error(err.message || "স্ট্যাটাস পরিবর্তন করা যায়নি");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await adminApi.deleteStaff(id);
      setConfirmDeleteId(null);
      toast.success("স্টাফ অ্যাকাউন্ট রিমুভ হয়েছে");
      await loadStaff();
    } catch (err: any) {
      toast.error(err.message || "রিমুভ করা যায়নি");
    }
  };

  return (
    <div className="space-y-6">
      {/* RBAC Permissions Overview */}
      <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#19674D]" />
          <h3 className="font-display text-base font-bold text-[#0D3326]">
            Role-Based Access Control (RBAC) — রোল ও অনুমতিসমূহ
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {ROLE_OPTIONS.map((r) => (
            <div key={r} className="rounded-xl border border-[#19674D]/35 bg-white p-3 space-y-1.5">
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ROLE_META[r].badgeClass}`}>
                {ROLE_META[r].label}
              </span>
              <p className="text-xs text-[#2A4D40] leading-relaxed">{ROLE_META[r].summary}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Add Staff Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-[#19674D]" />
          <h3 className="font-display text-base font-bold text-[#0D3326]">নতুন স্টাফ যোগ করুন (Add Staff)</h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-bold text-[#0D3326]">
            পূর্ণ নাম *
            <input
              required
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="যেমন: তানভীর হাসান"
              className="mt-1 h-10 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 text-xs font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            ইউজারনেম (ইংরেজি) *
            <input
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="tanvir_mgr"
              className="mt-1 h-10 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 text-xs font-medium lowercase"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            রোল (Role) *
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as AdminRole)}
              className="mt-1 h-10 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 text-xs font-bold"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>{ROLE_META[r].label}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *
            <div className="relative mt-1">
              <input
                type={showNewPass ? "text" : "password"}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full rounded-xl border border-[#19674D]/55 bg-white pl-3 pr-9 text-xs font-medium"
              />
              <button
                type="button"
                aria-label="পাসওয়ার্ড দেখুন"
                onClick={() => setShowNewPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#2A4D40]"
              >
                {showNewPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </label>
        </div>
        <button
          type="submit"
          disabled={creating}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0D3B2C] px-5 text-xs font-bold text-white hover:bg-[#175742] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> {creating ? "তৈরি হচ্ছে..." : "স্টাফ যোগ করুন"}
        </button>
      </form>

      {/* Staff Directory Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#19674D]/65 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#19674D]/30 bg-[#EDF7F3] text-[#0D3326]">
            <tr>
              <th className="p-3">স্টাফ ও ইউজারনেম</th>
              <th className="p-3">রোল</th>
              <th className="p-3">অবস্থা</th>
              <th className="p-3">সর্বশেষ লগইন</th>
              <th className="p-3 text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#19674D]/15">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-[#2A4D40]">লোড হচ্ছে...</td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-[#2A4D40]">কোনো স্টাফ পাওয়া যায়নি।</td>
              </tr>
            ) : (
              staff.map((m) => {
                const isSelf = m.id === currentUserId;
                return (
                  <tr key={m.id} className="hover:bg-[#F7FCF9]">
                    <td className="p-3">
                      <p className="font-bold text-[#0D3326]">
                        {m.fullName} {isSelf && <span className="ml-1 text-[10px] text-[#19674D]">(আপনি)</span>}
                      </p>
                      <p className="text-[11px] font-mono text-[#2A4D40]">@{m.username}</p>
                    </td>
                    <td className="p-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ROLE_META[m.role]?.badgeClass || "bg-gray-100"}`}>
                        {ROLE_META[m.role]?.label || m.role}
                      </span>
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          m.active ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-800"
                        }`}
                      >
                        {m.active ? <UserCheck className="h-3 w-3" /> : <UserX className="h-3 w-3" />}
                        {m.active ? "সক্রিয়" : "নিষ্ক্রিয়"}
                      </span>
                    </td>
                    <td className="p-3 text-[11px] text-[#2A4D40]">
                      {m.lastLoginAt ? m.lastLoginAt : "এখনো লগইন করেননি"}
                    </td>
                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#19674D]/45 px-2.5 py-1 font-bold text-[#0D3326] hover:bg-[#E2F1EC]"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> এডিট
                      </button>
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleToggleActive(m)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold disabled:opacity-40 ${
                          m.active
                            ? "border-amber-300 text-amber-800 hover:bg-amber-50"
                            : "border-emerald-300 text-emerald-800 hover:bg-emerald-50"
                        }`}
                      >
                        {m.active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}
                      </button>
                      {confirmDeleteId === m.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(m.id)}
                            className="rounded-lg bg-red-600 px-2.5 py-1 font-bold text-white hover:bg-red-700"
                          >
                            নিশ্চিত রিমুভ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-gray-300 px-2 py-1 font-bold text-gray-700"
                          >
                            বাতিল
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setConfirmDeleteId(m.id)}
                          title="স্টাফ রিমুভ করুন"
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 font-bold text-red-700 hover:bg-red-50 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Staff Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-3xl border-2 border-[#19674D] bg-[#F3FAF7] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0D3326]">
                স্টাফ এডিট (@{editing.username})
              </h3>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block text-xs font-bold text-[#0D3326]">
              পূর্ণ নাম
              <input
                required
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-bold text-[#0D3326]">
              রোল (Role)
              <select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as AdminRole)}
                className="mt-1 h-10 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm font-bold"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{ROLE_META[r].label}</option>
                ))}
              </select>
            </label>
            {editing.id === currentUserId && (
              <p className="rounded-xl bg-[#E2F1EC] px-3 py-2 text-[11px] font-medium text-[#0D3326]">
                {staff.filter((s) => s.role === "admin" && s.active).length <= 1 && editing.role === "admin"
                  ? "দ্রষ্টব্য: এটি একমাত্র সক্রিয় Admin অ্যাকাউন্ট। অন্য রোল নির্বাচন করতে আগে আরেকজন সক্রিয় Admin যোগ করুন।"
                  : "সতর্কতা: নিজের রোল পরিবর্তন করলে আপনার বর্তমান প্যানেল অ্যাক্সেস সাথে সাথে বদলে যাবে।"}
              </p>
            )}
            <label className="block text-xs font-bold text-[#0D3326]">
              নতুন পাসওয়ার্ড সেট করুন (ঐচ্ছিক)
              <input
                type="password"
                minLength={6}
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="পরিবর্তন না চাইলে খালি রাখুন"
                className="mt-1 h-10 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-full border border-[#19674D]/55 px-4 py-2 text-xs font-bold text-[#0D3326]"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-5 py-2 text-xs font-bold text-white hover:bg-[#175742] disabled:opacity-50"
              >
                <Check className="h-4 w-4" /> {savingEdit ? "সেভ হচ্ছে..." : "আপডেট করুন"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
