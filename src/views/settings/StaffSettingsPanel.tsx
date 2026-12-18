import React, { useMemo, useState } from "react";
import { Edit2, Loader2, Plus, RotateCcw, Trash2, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { SearchBar } from "../../components/common/SearchBar";
import { FilterDropdown } from "../../components/common/FilterDropdown";
import {
  StaffMember,
  useAddStaffMemberMutation,
  useDeleteStaffMemberMutation,
  useGetStaffMembersQuery,
  useLazyGetStaffMemberByIdQuery,
  useUpdateStaffMemberMutation,
} from "../../api/platform/staffSettingsApi";
import { useGetRolesQuery } from "../../api/platform/roleSettingsApi";
import type { SettingsSuite } from "../../api/platform/settingsSuite";
import { getApiErrorMessage } from "../../utils/formValidation";
import { DeleteConfirmationModal } from "../../components/common/DeleteConfirmationModal";

interface StaffSettingsPanelProps {
  suite: SettingsSuite;
}

export const StaffSettingsPanel: React.FC<StaffSettingsPanelProps> = ({
  suite,
}) => {
  const { isAdmin, isSuperAdmin, currentUser, showToast } = useAuth();
  const canManageSettings = Boolean(isAdmin || isSuperAdmin);

  const [pendingSearch, setPendingSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [pendingStatus, setPendingStatus] = useState<string>("ALL");
  const [appliedStatus, setAppliedStatus] = useState<string>("ALL");
  const {
    data: staffRes,
    isLoading: isStaffLoading,
    isFetching: isStaffFetching,
    isError: isStaffError,
    error: staffErrorObj,
    refetch: refetchStaff,
  } = useGetStaffMembersQuery(
    {
      search: appliedSearch.trim() || undefined,
      status: appliedStatus !== "ALL" ? appliedStatus : undefined,
    },
    { skip: !canManageSettings },
  );
  const [addStaffMember, { isLoading: isAddingStaff }] =
    useAddStaffMemberMutation();
  const [updateStaffMember, { isLoading: isUpdatingStaff }] =
    useUpdateStaffMemberMutation();
  const [fetchStaffById] = useLazyGetStaffMemberByIdQuery();
  const [deleteStaffMember] = useDeleteStaffMemberMutation();
  const [deletingStaffId, setDeletingStaffId] = useState<string | null>(null);
  const [deleteStaffTarget, setDeleteStaffTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleteStaffError, setDeleteStaffError] = useState<string | null>(null);
  const { data: liveRolesRes } = useGetRolesQuery(
    { status: "Active", suite },
    { skip: !canManageSettings },
  );

  const staffMembers: StaffMember[] = useMemo(
    () => (Array.isArray(staffRes?.data) ? staffRes.data : []),
    [staffRes],
  );

  // Roles from GET /settings/roles + fallback discovered from live staff list / current user
  const availableStaffRoles = useMemo(() => {
    const map = new Map<string, string>();
    const apiRoles = Array.isArray(liveRolesRes?.data) ? liveRolesRes.data : [];
    for (const r of apiRoles) {
      if (r.id) {
        map.set(r.id, r.roleName || r.name || "Role");
      }
    }
    for (const s of staffMembers) {
      if (s.role?.id && s.role?.name && !map.has(s.role.id)) {
        map.set(s.role.id, s.role.name);
      }
    }
    const cuRole = (currentUser as any)?.role;
    const cuRoleId = (currentUser as any)?.roleId || cuRole?.id;
    const cuRoleName = cuRole?.name || cuRole?.roleName;
    if (
      cuRoleId &&
      cuRoleName &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        String(cuRoleId),
      ) &&
      !map.has(String(cuRoleId))
    ) {
      map.set(String(cuRoleId), String(cuRoleName));
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [liveRolesRes, staffMembers, currentUser]);

  // Add / Edit staff modal state
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffPhone, setNewStaffPhone] = useState("");
  const [newStaffRoleId, setNewStaffRoleId] = useState("");
  const [newStaffDept, setNewStaffDept] = useState("Accounts");
  const [newStaffStatus, setNewStaffStatus] = useState<
    "Active" | "Inactive" | "Invited"
  >("Active");
  const [staffModalError, setStaffModalError] = useState<string | null>(null);

  const openAddStaffModal = () => {
    setEditingStaff(null);
    setNewStaffName("");
    setNewStaffEmail("");
    setNewStaffPhone("");
    setNewStaffRoleId("");
    setNewStaffDept("Accounts");
    setNewStaffStatus("Active");
    setStaffModalError(null);
    setIsStaffModalOpen(true);
  };

  const openEditStaffModal = async (member: StaffMember) => {
    setEditingStaff(member);
    setNewStaffName(member.name || "");
    setNewStaffEmail(member.email || "");
    setNewStaffPhone(member.phone || "");
    setNewStaffRoleId(member.roleId || member.role?.id || "");
    setNewStaffDept(member.department || "");
    setNewStaffStatus(
      (member.status as "Active" | "Inactive" | "Invited") || "Active",
    );
    setStaffModalError(null);
    setIsStaffModalOpen(true);

    try {
      const fresh = await fetchStaffById(member.id).unwrap();
      if (fresh?.data) {
        const s = fresh.data;
        setEditingStaff(s);
        setNewStaffName(s.name || "");
        setNewStaffEmail(s.email || "");
        setNewStaffPhone(s.phone || "");
        setNewStaffRoleId(s.roleId || s.role?.id || "");
        setNewStaffDept(s.department || "");
        setNewStaffStatus(
          (s.status as "Active" | "Inactive" | "Invited") || "Active",
        );
      }
    } catch {
      /* keep list row values */
    }
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffModalError(null);
    if (!newStaffName.trim() || (!editingStaff && !newStaffEmail.trim())) {
      setStaffModalError(
        editingStaff
          ? "Please enter staff name."
          : "Please enter staff name and email address.",
      );
      return;
    }

    const validRoleId =
      newStaffRoleId.trim() &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        newStaffRoleId.trim(),
      )
        ? newStaffRoleId.trim()
        : undefined;

    try {
      if (editingStaff) {
        const res = await updateStaffMember({
          id: editingStaff.id,
          payload: {
            name: newStaffName.trim(),
            phone: newStaffPhone.trim() || null,
            department: newStaffDept.trim() || null,
            roleId: validRoleId ?? null,
            status: newStaffStatus,
          },
        }).unwrap();
        setIsStaffModalOpen(false);
        setEditingStaff(null);
        showToast(
          "success",
          "Staff Updated",
          res?.message || `${newStaffName.trim()} updated successfully.`,
        );
        return;
      }

      const payload: {
        name: string;
        email: string;
        phone?: string;
        roleId?: string;
        department?: string;
        status?: "Active" | "Inactive" | "Invited";
      } = {
        name: newStaffName.trim(),
        email: newStaffEmail.trim(),
        status: newStaffStatus,
      };
      if (newStaffPhone.trim()) payload.phone = newStaffPhone.trim();
      if (newStaffDept.trim()) payload.department = newStaffDept.trim();
      if (validRoleId) payload.roleId = validRoleId;

      const res = await addStaffMember(payload).unwrap();
      setIsStaffModalOpen(false);
      setNewStaffName("");
      setNewStaffEmail("");
      setNewStaffPhone("");
      setNewStaffRoleId("");
      setNewStaffDept("Accounts");
      setNewStaffStatus("Active");
      setStaffModalError(null);
      showToast(
        "success",
        "Staff Member Added",
        res?.message || `${payload.name} added successfully.`,
      );
    } catch (err) {
      const msg = getApiErrorMessage(
        err,
        editingStaff
          ? "Failed to update staff member."
          : "Failed to add staff member.",
      );
      setStaffModalError(msg);
      showToast(
        "error",
        editingStaff ? "Update Staff Failed" : "Add Staff Failed",
        msg,
      );
    }
  };

  const handleDeleteStaff = (id: string, name: string) => {
    setDeleteStaffError(null);
    setDeleteStaffTarget({ id, name });
  };

  const handleConfirmDeleteStaff = async () => {
    if (!deleteStaffTarget) return;
    const { id, name } = deleteStaffTarget;
    setDeletingStaffId(id);
    setDeleteStaffError(null);
    try {
      const res = await deleteStaffMember(id).unwrap();
      showToast(
        "success",
        "Staff Removed",
        res?.message || `${name} has been removed.`,
      );
      setDeleteStaffTarget(null);
    } catch (err) {
      const msg = getApiErrorMessage(err, `Failed to remove ${name}.`);
      setDeleteStaffError(msg);
      showToast("error", "Remove Failed", msg);
    } finally {
      setDeletingStaffId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">Staff Members</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage organization staff, roles, and access status.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddStaffModal}
          className="h-10 px-4 bg-[#33077C] hover:bg-[#432eb5] text-white text-xs sm:text-[13px] font-bold rounded-xl shadow-md transition-all active:scale-[0.98] flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add Staff Member</span>
        </button>
      </div>

      {/* Filter Bar (search + status -> GET /settings/staff) */}
      <SearchBar
        value={pendingSearch}
        onChange={(val) => setPendingSearch(val)}
        placeholder="Search staff by name, email, phone or department..."
        onSubmit={() => {
          setAppliedSearch(pendingSearch);
          setAppliedStatus(pendingStatus);
        }}
        onReset={() => {
          setPendingSearch("");
          setAppliedSearch("");
          setPendingStatus("ALL");
          setAppliedStatus("ALL");
        }}
        filterSlot={
          <div className="flex items-center gap-2.5 flex-wrap">
            <FilterDropdown
              options={[
                { label: "Status : All", value: "ALL" },
                { label: "Active", value: "Active", dotColor: "#10b981" },
                { label: "Invited", value: "Invited", dotColor: "#f59e0b" },
                { label: "Inactive", value: "Inactive", dotColor: "#64748b" },
              ]}
              value={pendingStatus}
              onChange={(val) => setPendingStatus(val)}
              placeholder="Status : All"
            />
          </div>
        }
        rightSlot={
          <div className="flex items-center gap-3 pr-1">
            <span className="text-xs font-semibold text-slate-500">
              Total Staff :{" "}
              <span className="text-[#33077C] font-bold">
                {staffMembers.length}
              </span>
            </span>
          </div>
        }
      />

      {isStaffLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#33077C]" />
          <span>Loading staff members...</span>
        </div>
      ) : isStaffError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-rose-700 font-medium">
            {getApiErrorMessage(
              staffErrorObj,
              "Failed to fetch staff members.",
            )}
          </div>
          <button
            type="button"
            onClick={() => void refetchStaff()}
            className="h-8 px-3 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : staffMembers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/40 py-10 text-center space-y-1">
          <Users className="w-7 h-7 text-slate-300 mx-auto" />
          <p className="text-xs font-semibold text-slate-600">
            No staff members found
          </p>
          <p className="text-[11px] text-slate-400">
            Add a staff member or adjust your search filters.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 relative">
          {isStaffFetching && (
            <div className="h-0.5 w-full bg-[#33077C]/20 overflow-hidden">
              <div className="h-full w-1/3 bg-[#33077C] animate-pulse" />
            </div>
          )}
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4">Member Name</th>
                <th className="py-3 px-4">Email &amp; Phone</th>
                <th className="py-3 px-4">Role / Department</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700 font-medium">
              {staffMembers.map((m) => (
                <tr
                  key={m.id}
                  className="hover:bg-slate-50/70 transition-colors"
                >
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#33077C] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                        {(m.name || "?").substring(0, 2).toUpperCase()}
                      </div>
                      <span className="font-bold text-slate-900 text-xs sm:text-[13px]">
                        {m.name}
                      </span>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-slate-600 font-medium">
                    <div>{m.email}</div>
                    {m.phone && (
                      <div className="text-[11px] text-slate-400">
                        {m.phone}
                      </div>
                    )}
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-800">
                      {m.role?.name || "—"}
                    </div>
                    <div className="text-[11px] text-slate-400 font-normal">
                      {m.department || "—"}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold text-[11px] border ${
                        m.status === "Active"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : m.status === "Invited"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          m.status === "Active"
                            ? "bg-emerald-500 animate-pulse"
                            : m.status === "Invited"
                              ? "bg-amber-500"
                              : "bg-slate-400"
                        }`}
                      />
                      {m.status}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => void openEditStaffModal(m)}
                        className="w-8 h-8 rounded-lg hover:bg-purple-50 text-slate-400 hover:text-[#33077C] transition-colors inline-flex items-center justify-center cursor-pointer"
                        title="Edit staff"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingStaffId === m.id}
                        onClick={() => void handleDeleteStaff(m.id, m.name)}
                        className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                        title="Remove staff"
                      >
                        {deletingStaffId === m.id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Staff Modal */}
      {isStaffModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-150 overflow-y-auto">
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingStaff ? "Edit Staff Member" : "Add Staff Member"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsStaffModalOpen(false);
                  setEditingStaff(null);
                }}
                className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {staffModalError && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {staffModalError}
              </div>
            )}

            <form
              noValidate
              onSubmit={(e) => void handleSaveStaff(e)}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs sm:text-[13px] outline-none focus:border-[#33077C]"
                  placeholder="e.g. Priya Raman"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editingStaff)}
                    value={newStaffEmail}
                    onChange={(e) => setNewStaffEmail(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs sm:text-[13px] outline-none focus:border-[#33077C] disabled:bg-slate-50 disabled:text-slate-500"
                    placeholder="e.g. priya@apexglobal.in"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={newStaffPhone}
                    onChange={(e) => setNewStaffPhone(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs sm:text-[13px] outline-none focus:border-[#33077C]"
                    placeholder="e.g. +919876543210"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={newStaffDept}
                    onChange={(e) => setNewStaffDept(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs sm:text-[13px] outline-none focus:border-[#33077C]"
                    placeholder="e.g. Accounts"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Status
                  </label>
                  <select
                    value={newStaffStatus}
                    onChange={(e) =>
                      setNewStaffStatus(
                        e.target.value as "Active" | "Inactive" | "Invited",
                      )
                    }
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs sm:text-[13px] bg-white outline-none focus:border-[#33077C]"
                  >
                    <option value="Active">Active</option>
                    <option value="Invited">Invited</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {availableStaffRoles.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Role (Optional)
                  </label>
                  <select
                    value={newStaffRoleId}
                    onChange={(e) => setNewStaffRoleId(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs sm:text-[13px] bg-white outline-none focus:border-[#33077C]"
                  >
                    <option value="">Default / Unassigned</option>
                    {availableStaffRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isAddingStaff || isUpdatingStaff}
                  onClick={() => {
                    setIsStaffModalOpen(false);
                    setEditingStaff(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingStaff || isUpdatingStaff}
                  className="px-5 py-2 rounded-xl bg-[#33077C] hover:bg-[#432eb5] text-white text-xs font-bold shadow-md cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {(isAddingStaff || isUpdatingStaff) && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>
                    {isAddingStaff || isUpdatingStaff
                      ? editingStaff
                        ? "Saving..."
                        : "Adding..."
                      : editingStaff
                        ? "Save Changes"
                        : "Add Member"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeleteConfirmationModal
        isOpen={Boolean(deleteStaffTarget)}
        onClose={() => {
          if (!deletingStaffId) {
            setDeleteStaffTarget(null);
            setDeleteStaffError(null);
          }
        }}
        onConfirm={() => void handleConfirmDeleteStaff()}
        title="Delete Staff Member"
        entityName="Staff Member"
        recordName={deleteStaffTarget?.name}
        isLoading={Boolean(deletingStaffId)}
        error={deleteStaffError}
      />
    </div>
  );
};
