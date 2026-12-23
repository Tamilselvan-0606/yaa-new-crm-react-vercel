import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Edit2,
  Eye,
  Loader2,
  MoreVertical,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { SearchBar } from "../../components/common/SearchBar";
import { FilterDropdown } from "../../components/common/FilterDropdown";
import { CustomSelect } from "../../components/common/CustomSelect";
import { Pagination } from "../../components/common/Pagination";
import { DeleteConfirmationModal } from "../../components/common/DeleteConfirmationModal";
import {
  ApiRoleRecord,
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useGetRolesQuery,
  useLazyGetRoleByIdQuery,
  useUpdateRoleMutation,
} from "../../api/platform/roleSettingsApi";
import type { SettingsSuite } from "../../api/platform/settingsSuite";
import { getApiErrorMessage } from "../../utils/formValidation";
import {
  generateFullModulePermissionsList,
  ModulePermissionItem,
  RolePermissionActions,
} from "./settingsTypes";

interface RolePermissionsPanelProps {
  suite: SettingsSuite;
  isPlatformAdmin?: boolean;
}

const SUITE_EXCLUDED_MODULE_ROOTS: Record<SettingsSuite, Set<string>> = {
  PLATFORM: new Set(["sale_management", "work_mgmt"]),
  CLIENT_MANAGEMENT: new Set(["organizations", "subscriptions", "sale_management"]),
  SALES_MANAGEMENT: new Set(["organizations", "subscriptions"]),
};

const emptyActions = (): RolePermissionActions => ({
  add: false,
  view: false,
  edit: false,
  delete: false,
  approval: false,
});

const buildEditableModulePermissions = (
  suite: SettingsSuite,
  apiRole?: ApiRoleRecord | null,
  defaultAllEnabled = false,
): ModulePermissionItem[] => {
  const excludedRoots = SUITE_EXCLUDED_MODULE_ROOTS[suite] || new Set<string>();
  const baseList = generateFullModulePermissionsList(defaultAllEnabled).filter(
    (item) =>
      !excludedRoots.has(item.moduleId) &&
      (!item.parentModuleId || !excludedRoots.has(item.parentModuleId)),
  );

  if (!apiRole) return baseList;

  const byId = new Map<string, ModulePermissionItem>();
  for (const item of baseList) {
    byId.set(item.moduleId, {
      ...item,
      actions: { ...item.actions },
    });
  }

  const serverItems: ModulePermissionItem[] = [];
  if (Array.isArray(apiRole.modulePermissions) && apiRole.modulePermissions.length > 0) {
    for (const mp of apiRole.modulePermissions) {
      serverItems.push({
        moduleId: mp.moduleId,
        moduleName: mp.moduleName || mp.moduleId,
        isSubModule: Boolean(mp.isSubModule),
        parentModuleId: mp.parentModuleId || undefined,
        actions: {
          add: Boolean(mp.actions?.add),
          view: Boolean(mp.actions?.view),
          edit: Boolean(mp.actions?.edit),
          delete: Boolean(mp.actions?.delete),
          approval: Boolean(mp.actions?.approval),
        },
      });
    }
  } else if (apiRole.permissions && typeof apiRole.permissions === "object") {
    for (const [moduleId, entry] of Object.entries(apiRole.permissions)) {
      if (!entry) continue;
      serverItems.push({
        moduleId,
        moduleName: entry.moduleName || moduleId,
        isSubModule: Boolean(entry.isSubModule),
        parentModuleId: entry.parentModuleId || undefined,
        actions: {
          add: Boolean(entry.add),
          view: Boolean(entry.view),
          edit: Boolean(entry.edit),
          delete: Boolean(entry.delete),
          approval: Boolean(entry.approval),
        },
      });
    }
  }

  for (const srv of serverItems) {
    const existing = byId.get(srv.moduleId);
    if (existing) {
      existing.actions = { ...srv.actions };
    } else {
      byId.set(srv.moduleId, {
        ...srv,
        actions: { ...emptyActions(), ...srv.actions },
      });
    }
  }

  return Array.from(byId.values());
};

const formatRoleDate = (raw?: string): string => {
  if (!raw) return "—";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const RolePermissionsPanel: React.FC<RolePermissionsPanelProps> = ({
  suite,
  isPlatformAdmin = false,
}) => {
  const { isAdmin, isSuperAdmin, showToast } = useAuth();
  const canManageSettings = Boolean(isAdmin || isSuperAdmin);

  const [pendingSearch, setPendingSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [pendingStatus, setPendingStatus] = useState("ALL");
  const [appliedStatus, setAppliedStatus] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const {
    data: rolesRes,
    isLoading: isRolesLoading,
    isFetching: isRolesFetching,
    isError: isRolesError,
    error: rolesErrorObj,
    refetch: refetchRoles,
  } = useGetRolesQuery(
    {
      search: appliedSearch.trim() || undefined,
      status: appliedStatus !== "ALL" ? appliedStatus : undefined,
      suite,
      stripOrganizationHeader: isPlatformAdmin,
    },
    { skip: !canManageSettings },
  );
  const [fetchRoleById] = useLazyGetRoleByIdQuery();
  const [createRole, { isLoading: isCreatingRole }] = useCreateRoleMutation();
  const [updateRole, { isLoading: isUpdatingRole }] = useUpdateRoleMutation();
  const [deleteRole] = useDeleteRoleMutation();
  const [deletingRoleId, setDeletingRoleId] = useState<string | null>(null);
  const [deleteRoleTarget, setDeleteRoleTarget] = useState<{
    role: ApiRoleRecord;
    name: string;
  } | null>(null);
  const [deleteRoleError, setDeleteRoleError] = useState<string | null>(null);

  const roleList: ApiRoleRecord[] = useMemo(
    () => (Array.isArray(rolesRes?.data) ? rolesRes.data : []),
    [rolesRes],
  );
  const paginatedRoles = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return roleList.slice(start, start + pageSize);
  }, [roleList, currentPage, pageSize]);

  const [activeRoleDropdownId, setActiveRoleDropdownId] = useState<
    string | null
  >(null);
  const [roleDropdownPos, setRoleDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);

  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"view" | "edit" | "add">("view");
  const [editingRole, setEditingRole] = useState<ApiRoleRecord | null>(null);
  const [isLoadingRoleDetail, setIsLoadingRoleDetail] = useState(false);

  const [formRoleName, setFormRoleName] = useState("");
  const [formRoleDescription, setFormRoleDescription] = useState("");
  const [formRoleStatus, setFormRoleStatus] = useState<"Active" | "Inactive">(
    "Active",
  );
  const [formAdminAccess, setFormAdminAccess] = useState<boolean>(false);
  const [formModulePermissions, setFormModulePermissions] = useState<
    ModulePermissionItem[]
  >([]);

  const hydrateModalFromRole = (role: ApiRoleRecord) => {
    setEditingRole(role);
    setFormRoleName(role.roleName || role.name || "");
    setFormRoleDescription(role.description || "");
    setFormRoleStatus(
      role.status === "Inactive" ? "Inactive" : "Active",
    );
    setFormAdminAccess(Boolean(role.adminAccess));
    setFormModulePermissions(buildEditableModulePermissions(suite, role, false));
  };

  const openRoleDetailModal = async (
    role: ApiRoleRecord,
    mode: "view" | "edit",
  ) => {
    hydrateModalFromRole(role);
    setModalMode(mode);
    setIsRoleModalOpen(true);
    setIsLoadingRoleDetail(true);
    try {
      const res = await fetchRoleById({
        id: role.id,
        stripOrganizationHeader: isPlatformAdmin,
      }).unwrap();
      if (res?.data) {
        hydrateModalFromRole(res.data);
      }
    } catch {
      /* retain list row snapshot */
    } finally {
      setIsLoadingRoleDetail(false);
    }
  };

  const handleOpenViewRole = (role: ApiRoleRecord) => {
    void openRoleDetailModal(role, "view");
  };

  const handleOpenEditRole = (role: ApiRoleRecord) => {
    void openRoleDetailModal(role, "edit");
  };

  const handleOpenAddRole = () => {
    setEditingRole(null);
    setFormRoleName("");
    setFormRoleDescription("");
    setFormRoleStatus("Active");
    setFormAdminAccess(false);
    setFormModulePermissions(buildEditableModulePermissions(suite, null, false));
    setIsLoadingRoleDetail(false);
    setModalMode("add");
    setIsRoleModalOpen(true);
  };

  const handleDeleteRole = (role: ApiRoleRecord) => {
    const roleLabel = role.roleName || role.name || "Role";
    if (role.isSystem || role.type === "System") {
      showToast(
        "error",
        "Protected Role",
        `System role "${roleLabel}" cannot be deleted.`,
      );
      return;
    }
    setDeleteRoleError(null);
    setDeleteRoleTarget({ role, name: roleLabel });
  };

  const handleConfirmDeleteRole = async () => {
    if (!deleteRoleTarget) return;
    const { role, name } = deleteRoleTarget;
    setDeletingRoleId(role.id);
    setDeleteRoleError(null);
    try {
      const res = await deleteRole({
        id: role.id,
        suite,
        stripOrganizationHeader: isPlatformAdmin,
      }).unwrap();
      setDeleteRoleTarget(null);
      showToast(
        "success",
        "Role Removed",
        res?.message || `Role "${name}" has been deleted.`,
      );
    } catch (err) {
      const msg = getApiErrorMessage(err, `Failed to delete role "${name}".`);
      setDeleteRoleError(msg);
      showToast("error", "Delete Failed", msg);
    } finally {
      setDeletingRoleId(null);
    }
  };

  const handleToggleModuleAction = (
    moduleId: string,
    actionKey: keyof RolePermissionActions,
  ) => {
    if (modalMode === "view") return;
    setFormModulePermissions((prev) =>
      prev.map((item) => {
        if (item.moduleId !== moduleId) return item;
        return {
          ...item,
          actions: {
            ...item.actions,
            [actionKey]: !item.actions[actionKey],
          },
        };
      }),
    );
  };

  const handleToggleAllAccess = (moduleId: string, enableAll: boolean) => {
    if (modalMode === "view") return;
    setFormModulePermissions((prev) => {
      const isParent = prev.some((item) => item.parentModuleId === moduleId);

      return prev.map((item) => {
        if (
          item.moduleId === moduleId ||
          (isParent && item.parentModuleId === moduleId)
        ) {
          return {
            ...item,
            actions: {
              add: enableAll,
              view: enableAll,
              edit: enableAll,
              delete: enableAll,
              approval: enableAll,
            },
          };
        }
        return item;
      });
    });
  };

  const handleSaveRoleModal = async () => {
    if (modalMode === "view") return;
    if (!formRoleName.trim()) {
      showToast("error", "Validation Error", "Please enter a valid role name.");
      return;
    }

    const modulePermissionsPayload = formModulePermissions.map((mp) => ({
      moduleId: mp.moduleId,
      moduleName: mp.moduleName,
      isSubModule: Boolean(mp.isSubModule),
      parentModuleId: mp.parentModuleId || null,
      actions: { ...mp.actions },
    }));

    const payload = {
      roleName: formRoleName.trim(),
      description: formRoleDescription.trim() || undefined,
      status: formRoleStatus,
      adminAccess: formAdminAccess,
      modulePermissions: modulePermissionsPayload,
    };

    try {
      if (modalMode === "edit" && editingRole) {
        const res = await updateRole({
          id: editingRole.id,
          suite,
          stripOrganizationHeader: isPlatformAdmin,
          payload,
        }).unwrap();
        showToast(
          "success",
          "Role Updated",
          res?.message || `Permissions for "${payload.roleName}" updated successfully.`,
        );
      } else if (modalMode === "add") {
        const res = await createRole({
          suite,
          stripOrganizationHeader: isPlatformAdmin,
          payload,
        }).unwrap();
        showToast(
          "success",
          "Role Created",
          res?.message || `New role "${payload.roleName}" added successfully.`,
        );
      }
      setIsRoleModalOpen(false);
    } catch (err) {
      showToast(
        "error",
        modalMode === "edit" ? "Update Failed" : "Create Failed",
        getApiErrorMessage(err, "Failed to save role permissions."),
      );
    }
  };

  const isSavingRole = isCreatingRole || isUpdatingRole;
  const isViewOnly = modalMode === "view";

  return (
    <div className="space-y-6">
      {/* Header & Add Role */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Roles &amp; Permissions
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure granular role permissions and module access across the
            platform.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAddRole}
          className="h-10 px-4 bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold rounded-xl shadow-md transition-all active:scale-[0.98] flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add Role</span>
        </button>
      </div>

      {/* Search Bar & Status Filter */}
      <SearchBar
        value={pendingSearch}
        onChange={(val) => setPendingSearch(val)}
        placeholder="Search by role name or description..."
        onSubmit={() => {
          setAppliedSearch(pendingSearch);
          setAppliedStatus(pendingStatus);
          setCurrentPage(1);
        }}
        onReset={() => {
          setPendingSearch("");
          setAppliedSearch("");
          setPendingStatus("ALL");
          setAppliedStatus("ALL");
          setCurrentPage(1);
        }}
        filterSlot={
          <FilterDropdown
            options={[
              { label: "Status : All", value: "ALL" },
              { label: "Active", value: "Active", dotColor: "#10b981" },
              { label: "Inactive", value: "Inactive", dotColor: "#64748b" },
            ]}
            value={pendingStatus}
            onChange={(val) => setPendingStatus(val)}
            placeholder="Status : All"
          />
        }
        rightSlot={
          <span className="text-xs sm:text-[13px] font-semibold text-slate-500 pr-2">
            Total Roles :{" "}
            <span className="text-primary-text font-bold">{roleList.length}</span>
          </span>
        }
      />

      {/* Roles Table */}
      {isRolesError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-rose-700 font-medium">
            {getApiErrorMessage(rolesErrorObj, "Failed to load roles.")}
          </div>
          <button
            type="button"
            onClick={() => void refetchRoles()}
            className="h-8 px-3 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden relative">
            {isRolesFetching && (
              <div className="h-0.5 w-full bg-primary/20 overflow-hidden">
                <div className="h-full w-1/3 bg-primary animate-pulse" />
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-slate-200 min-w-[750px]">
                <thead>
                  <tr className="bg-primary text-[11px] sm:text-[12px] font-bold text-white tracking-wider uppercase">
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white">
                      SERIAL NO
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white">
                      ROLE NAME
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white">
                      TYPE
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white">
                      CREATED DATE
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white text-center">
                      STATUS
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white text-center">
                      ADMIN ACCESS
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white text-center">
                      ACTION
                    </th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {isRolesLoading ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-16 text-center text-slate-500 border border-slate-200"
                      >
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Loader2 className="w-5 h-5 animate-spin text-primary-text" />
                          <span className="text-xs font-semibold text-slate-500">
                            Loading roles...
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : roleList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-16 text-center text-slate-400 border border-slate-200 font-medium"
                      >
                        {appliedSearch
                          ? `No roles found matching "${appliedSearch}".`
                          : "No roles configured yet."}
                      </td>
                    </tr>
                  ) : (
                    paginatedRoles.map((role, idx) => {
                      const displayName = role.roleName || role.name || "Role";
                      const displayType =
                        role.type || (role.isSystem ? "System" : "Custom");
                      const isActive = role.status === "Active";
                      const serialLabel =
                        role.serialNo !== undefined && role.serialNo !== null
                          ? String(role.serialNo)
                          : String((currentPage - 1) * pageSize + idx + 1);

                      return (
                        <tr
                          key={role.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-4 px-5 border border-slate-200 font-bold text-slate-800 text-xs sm:text-sm">
                            {serialLabel}
                          </td>
                          <td className="py-4 px-5 border border-slate-200">
                            <span className="font-bold text-slate-900 text-xs sm:text-sm block">
                              {displayName}
                            </span>
                            {role.description && (
                              <span className="text-[11px] text-slate-400 font-normal block mt-0.5 line-clamp-1">
                                {role.description}
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-5 border border-slate-200">
                            <span className="font-semibold text-slate-800 text-xs sm:text-sm">
                              {displayType}
                            </span>
                          </td>
                          <td className="py-4 px-5 border border-slate-200">
                            <div className="font-bold text-slate-900 text-xs">
                              {formatRoleDate(role.createdOn || role.createdAt)}
                            </div>
                            {typeof role.staffCount === "number" && (
                              <span className="text-[11px] text-slate-400 block mt-0.5 font-normal">
                                {role.staffCount} staff assigned
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-5 border border-slate-200 text-center">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-xs border ${
                                isActive
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isActive
                                    ? "bg-emerald-500 animate-pulse"
                                    : "bg-slate-400"
                                }`}
                              />
                              {role.status}
                            </span>
                          </td>
                          <td className="py-4 px-5 border border-slate-200 text-center">
                            <span
                              className={`text-xs sm:text-sm font-bold ${role.adminAccess ? "text-emerald-600" : "text-slate-500"}`}
                            >
                              {role.adminAccess ? "True" : "False"}
                            </span>
                          </td>
                          {/* Action: Three Dots Dropdown */}
                          <td className="py-4 px-5 border border-slate-200 text-center relative">
                            <div className="inline-block text-left">
                              <button
                                type="button"
                                disabled={deletingRoleId === role.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (activeRoleDropdownId === role.id) {
                                    setActiveRoleDropdownId(null);
                                    setRoleDropdownPos(null);
                                  } else {
                                    const rect =
                                      e.currentTarget.getBoundingClientRect();
                                    const spaceBelow =
                                      window.innerHeight - rect.bottom;
                                    const dropdownHeight = 180;

                                    if (
                                      spaceBelow < dropdownHeight &&
                                      rect.top > dropdownHeight
                                    ) {
                                      setRoleDropdownPos({
                                        bottom:
                                          window.innerHeight - rect.top + 6,
                                        right: window.innerWidth - rect.right,
                                      });
                                    } else {
                                      setRoleDropdownPos({
                                        top: rect.bottom + 6,
                                        right: window.innerWidth - rect.right,
                                      });
                                    }
                                    setActiveRoleDropdownId(role.id);
                                  }
                                }}
                                className="w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer bg-primary hover:bg-primary text-white shadow-xs active:scale-95 disabled:opacity-50"
                                title="More Actions"
                              >
                                {deletingRoleId === role.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                                ) : (
                                  <MoreVertical className="w-4 h-4 text-white" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            total={roleList.length}
            currentPage={currentPage}
            pageSize={pageSize}
            onPageChange={(page) => setCurrentPage(page)}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </>
      )}

      {/* Role Action Dropdown Menu Portal */}
      {activeRoleDropdownId &&
        roleDropdownPos &&
        (() => {
          const targetRole = roleList.find(
            (r) => r.id === activeRoleDropdownId,
          );
          if (!targetRole) return null;

          return (
            <>
              <div
                className="fixed inset-0 z-[9998]"
                onClick={() => {
                  setActiveRoleDropdownId(null);
                  setRoleDropdownPos(null);
                }}
              />
              <div
                style={{
                  position: "fixed",
                  ...(roleDropdownPos.bottom !== undefined
                    ? { bottom: `${roleDropdownPos.bottom}px` }
                    : { top: `${roleDropdownPos.top}px` }),
                  right: `${Math.min(Math.max(8, roleDropdownPos.right), Math.max(8, window.innerWidth - 204))}px`,
                }}
                className="w-48 max-w-[calc(100vw-1rem)] bg-white rounded-2xl shadow-2xl border border-slate-100 p-2 z-[9999] animate-in fade-in zoom-in-95 duration-100 text-left"
              >
                {/* 1. View */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoleDropdownId(null);
                    setRoleDropdownPos(null);
                    handleOpenViewRole(targetRole);
                  }}
                  className="w-full px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 flex items-center gap-3 transition-colors rounded-xl cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-full bg-orange-500 flex items-center justify-center text-white shrink-0 shadow-xs">
                    <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <span className="font-semibold text-slate-800 text-[13px]">
                    View
                  </span>
                </button>

                {/* 2. Edit */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoleDropdownId(null);
                    setRoleDropdownPos(null);
                    handleOpenEditRole(targetRole);
                  }}
                  className="w-full px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 flex items-center gap-3 transition-colors rounded-xl cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-full bg-[#7C3AED] flex items-center justify-center text-white shrink-0 shadow-xs">
                    <Edit2 className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <span className="font-semibold text-slate-800 text-[13px]">
                    Edit
                  </span>
                </button>

                {/* 3. Delete */}
                <button
                  type="button"
                  disabled={Boolean(targetRole.isSystem || targetRole.type === "System")}
                  onClick={() => {
                    setActiveRoleDropdownId(null);
                    setRoleDropdownPos(null);
                    void handleDeleteRole(targetRole);
                  }}
                  className="w-full px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <div className="w-7 h-7 rounded-full bg-rose-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                    <Trash2 className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <span className="font-semibold text-rose-600 text-[13px]">
                    Delete
                  </span>
                </button>
              </div>
            </>
          );
        })()}

      {/* MODAL: VIEW / EDIT / ADD ROLE WITH MODULE ON/OFF BUTTONS */}
      {isRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-2.5 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xl max-w-6xl w-full max-h-[93dvh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            {/* Modal Header exactly matching Add Organization */}
            <div
              className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4.5 text-white shrink-0"
              style={{ background: "#33077C" }}
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setIsRoleModalOpen(false)}
                  className="p-1.5 -ml-1 rounded-xl text-white hover:bg-white/20 active:scale-95 transition-all cursor-pointer flex items-center justify-center"
                  title="Go back"
                >
                  <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
                </button>
                <div>
                  <h3 className="text-xl font-bold tracking-tight text-white">
                    {modalMode === "view"
                      ? "View Role"
                      : modalMode === "edit"
                        ? "Edit Role"
                        : "Add Role"}
                  </h3>
                  <p className="text-xs sm:text-[13px] mt-0.5 text-white/90 font-medium">
                    Configure role profile, system permissions, and module
                    access
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 bg-white">
              {isLoadingRoleDetail && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary-text" />
                  <span>Loading role details...</span>
                </div>
              )}
              {/* 3 Fields Per Row + Description */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Role Name */}
                <div>
                  <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                    Role Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    disabled={isViewOnly}
                    value={formRoleName}
                    onChange={(e) => setFormRoleName(e.target.value)}
                    placeholder="Enter role name"
                    className="w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-[#4309A2]/10 disabled:bg-slate-50 disabled:text-slate-600 transition-all placeholder:text-slate-400"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Enter role name
                  </p>
                </div>

                {/* 2. Role Status */}
                <div>
                  <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                    Role Status <span className="text-rose-500">*</span>
                  </label>
                  <CustomSelect
                    disabled={isViewOnly}
                    value={formRoleStatus}
                    onChange={(val) =>
                      setFormRoleStatus(val as "Active" | "Inactive")
                    }
                    options={[
                      { value: "Active", label: "Active" },
                      { value: "Inactive", label: "Inactive" },
                    ]}
                    placeholder="Select role status"
                    activeColor="brand"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Set the active status for this role
                  </p>
                </div>

                {/* 3. Admin Access */}
                <div>
                  <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                    Admin Access <span className="text-rose-500">*</span>
                  </label>
                  <CustomSelect
                    disabled={isViewOnly}
                    value={formAdminAccess ? "true" : "false"}
                    onChange={(val) => setFormAdminAccess(val === "true")}
                    options={[
                      { value: "true", label: "True" },
                      { value: "false", label: "False" },
                    ]}
                    placeholder="Select admin access"
                    activeColor="brand"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Enable admin screens for employee login with this role
                  </p>
                </div>

                <div className="md:col-span-3">
                  <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                    Description
                  </label>
                  <input
                    type="text"
                    disabled={isViewOnly}
                    value={formRoleDescription}
                    onChange={(e) => setFormRoleDescription(e.target.value)}
                    placeholder="e.g. Creates invoices and records payments"
                    className="w-full h-10 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-[#4309A2]/10 disabled:bg-slate-50 disabled:text-slate-600 transition-all placeholder:text-slate-400"
                  />
                </div>
              </div>

              {/* Section 2: Role Permissions Table with Checkboxes */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#f2f9ed] border-b border-slate-200 text-slate-800 font-bold text-[11px] uppercase tracking-wider">
                        <th className="py-3.5 px-4 min-w-[200px] text-slate-800 font-extrabold">
                          MODULE ACCESS
                        </th>
                        <th className="py-3.5 px-3 text-center text-slate-800 font-extrabold">
                          ADD
                        </th>
                        <th className="py-3.5 px-3 text-center text-slate-800 font-extrabold">
                          VIEW
                        </th>
                        <th className="py-3.5 px-3 text-center text-slate-800 font-extrabold">
                          EDIT
                        </th>
                        <th className="py-3.5 px-3 text-center text-slate-800 font-extrabold">
                          DELETE
                        </th>
                        <th className="py-3.5 px-3 text-center text-slate-800 font-extrabold">
                          APPROVAL
                        </th>
                        <th className="py-3.5 px-3 text-center text-slate-800 font-extrabold">
                          ALL ACCESS
                        </th>
                        <th className="py-3.5 px-3 text-center text-slate-800 font-extrabold">
                          NO ACCESS
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700 font-medium">
                      {formModulePermissions.map((mod) => {
                        const allActionsEnabled =
                          mod.actions.add &&
                          mod.actions.view &&
                          mod.actions.edit &&
                          mod.actions.delete &&
                          mod.actions.approval;

                        const noActionsEnabled =
                          !mod.actions.add &&
                          !mod.actions.view &&
                          !mod.actions.edit &&
                          !mod.actions.delete &&
                          !mod.actions.approval;

                        const isSub = Boolean(mod.isSubModule);

                        return (
                          <tr
                            key={mod.moduleId}
                            className={`transition-colors ${
                              !isSub
                                ? "bg-slate-50/80 font-bold border-t border-slate-200"
                                : "hover:bg-slate-50/50 bg-white"
                            }`}
                          >
                            {/* Module Name with Distinct Sub-Module Tree Styling */}
                            <td
                              className={`py-3 px-4 ${isSub ? "pl-10" : "pl-4"}`}
                            >
                              <div className="flex items-center gap-2">
                                {isSub ? (
                                  <span className="text-slate-300 font-mono text-xs select-none">
                                    ↳
                                  </span>
                                ) : (
                                  <span className="w-2 h-2 rounded-full bg-primary" />
                                )}
                                <span
                                  className={`text-xs ${
                                    !isSub
                                      ? "font-bold text-slate-900 tracking-wide uppercase"
                                      : "font-medium text-slate-700"
                                  }`}
                                >
                                  {mod.moduleName}
                                </span>
                              </div>
                            </td>

                            {/* ADD Checkbox */}
                            <td className="py-3 px-3 text-center">
                              <label className="inline-flex items-center justify-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isViewOnly}
                                  checked={mod.actions.add}
                                  onChange={() =>
                                    handleToggleModuleAction(
                                      mod.moduleId,
                                      "add",
                                    )
                                  }
                                  className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 accent-[#33077C] cursor-pointer disabled:cursor-not-allowed"
                                />
                              </label>
                            </td>

                            {/* VIEW Checkbox */}
                            <td className="py-3 px-3 text-center">
                              <label className="inline-flex items-center justify-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isViewOnly}
                                  checked={mod.actions.view}
                                  onChange={() =>
                                    handleToggleModuleAction(
                                      mod.moduleId,
                                      "view",
                                    )
                                  }
                                  className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 accent-[#33077C] cursor-pointer disabled:cursor-not-allowed"
                                />
                              </label>
                            </td>

                            {/* EDIT Checkbox */}
                            <td className="py-3 px-3 text-center">
                              <label className="inline-flex items-center justify-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isViewOnly}
                                  checked={mod.actions.edit}
                                  onChange={() =>
                                    handleToggleModuleAction(
                                      mod.moduleId,
                                      "edit",
                                    )
                                  }
                                  className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 accent-[#33077C] cursor-pointer disabled:cursor-not-allowed"
                                />
                              </label>
                            </td>

                            {/* DELETE Checkbox */}
                            <td className="py-3 px-3 text-center">
                              <label className="inline-flex items-center justify-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isViewOnly}
                                  checked={mod.actions.delete}
                                  onChange={() =>
                                    handleToggleModuleAction(
                                      mod.moduleId,
                                      "delete",
                                    )
                                  }
                                  className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 accent-[#33077C] cursor-pointer disabled:cursor-not-allowed"
                                />
                              </label>
                            </td>

                            {/* APPROVAL Checkbox */}
                            <td className="py-3 px-3 text-center">
                              <label className="inline-flex items-center justify-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isViewOnly}
                                  checked={mod.actions.approval}
                                  onChange={() =>
                                    handleToggleModuleAction(
                                      mod.moduleId,
                                      "approval",
                                    )
                                  }
                                  className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 accent-[#33077C] cursor-pointer disabled:cursor-not-allowed"
                                />
                              </label>
                            </td>

                            {/* ALL ACCESS Checkbox */}
                            <td className="py-3 px-3 text-center">
                              <label className="inline-flex items-center justify-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isViewOnly}
                                  checked={allActionsEnabled}
                                  onChange={() =>
                                    handleToggleAllAccess(
                                      mod.moduleId,
                                      !allActionsEnabled,
                                    )
                                  }
                                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600/20 accent-emerald-600 cursor-pointer disabled:cursor-not-allowed"
                                />
                              </label>
                            </td>

                            {/* NO ACCESS Checkbox */}
                            <td className="py-3 px-3 text-center">
                              <label className="inline-flex items-center justify-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isViewOnly}
                                  checked={noActionsEnabled}
                                  onChange={() =>
                                    handleToggleAllAccess(mod.moduleId, false)
                                  }
                                  className="w-4 h-4 rounded border-slate-300 text-rose-500 focus:ring-rose-500/20 accent-rose-500 cursor-pointer disabled:cursor-not-allowed"
                                />
                              </label>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-100 flex items-center justify-end gap-2.5 sm:gap-3 shrink-0 bg-white">
              <button
                type="button"
                disabled={isSavingRole}
                onClick={() => setIsRoleModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer shadow-2xs flex items-center gap-2 disabled:opacity-50"
              >
                <X className="w-4 h-4 text-slate-500" />
                <span>{isViewOnly ? "Close" : "Cancel"}</span>
              </button>

              {!isViewOnly && (
                <button
                  type="button"
                  disabled={isSavingRole}
                  onClick={() => void handleSaveRoleModal()}
                  className="h-10 px-5 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2 disabled:opacity-50"
                >
                  {isSavingRole ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  )}
                  <span>{isSavingRole ? "Saving..." : "Save"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmationModal
        isOpen={Boolean(deleteRoleTarget)}
        onClose={() => {
          if (!deletingRoleId) {
            setDeleteRoleTarget(null);
            setDeleteRoleError(null);
          }
        }}
        onConfirm={() => void handleConfirmDeleteRole()}
        title="Delete Role"
        entityName="Role"
        recordName={deleteRoleTarget?.name}
        isLoading={Boolean(deletingRoleId)}
        error={deleteRoleError}
      />
    </div>
  );
};
