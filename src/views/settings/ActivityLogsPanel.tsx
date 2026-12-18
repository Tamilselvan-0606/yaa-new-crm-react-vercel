import React, { useMemo, useState } from "react";
import { History, Loader2, RotateCcw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  ActivityLogItem,
  useGetActivityLogsQuery,
} from "../../api/platform/activityLogApi";
import type { SettingsSuite } from "../../api/platform/settingsSuite";
import { SearchBar } from "../../components/common/SearchBar";
import { FilterDropdown } from "../../components/common/FilterDropdown";
import { getApiErrorMessage } from "../../utils/formValidation";

interface ActivityLogsPanelProps {
  suite: SettingsSuite;
  isPlatformAdmin?: boolean;
}

export const ActivityLogsPanel: React.FC<ActivityLogsPanelProps> = ({
  suite,
  isPlatformAdmin = false,
}) => {
  const { isAdmin, isSuperAdmin } = useAuth();
  const canManageSettings = Boolean(isAdmin || isSuperAdmin);

  const [pendingSearch, setPendingSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [pendingStatus, setPendingStatus] = useState("All");
  const [appliedStatus, setAppliedStatus] = useState("All");
  const [activityPage, setActivityPage] = useState(1);
  const {
    data: activityLogsRes,
    isLoading: isActivityLoading,
    isFetching: isActivityFetching,
    isError: isActivityError,
    error: activityErrorObj,
    refetch: refetchActivityLogs,
  } = useGetActivityLogsQuery(
    {
      search: appliedSearch.trim() || undefined,
      status: appliedStatus !== "All" ? appliedStatus : undefined,
      suite,
      stripOrganizationHeader: isPlatformAdmin,
      page: activityPage,
      limit: 20,
    },
    { skip: !canManageSettings },
  );
  const activityLogs: ActivityLogItem[] = useMemo(
    () => (Array.isArray(activityLogsRes?.data) ? activityLogsRes.data : []),
    [activityLogsRes],
  );
  const activityTotal =
    activityLogsRes?.pagination?.totalRecords ?? activityLogs.length;

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
            <History className="w-5 h-5 text-[#33077C]" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              Audit Trail & Activity Logs
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time immutable log of administrative actions, user logins, and
              critical system events.
            </p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <SearchBar
        value={pendingSearch}
        onChange={(val) => setPendingSearch(val)}
        placeholder="Search logs by user, action, module, or details..."
        onSubmit={() => {
          setAppliedSearch(pendingSearch);
          setAppliedStatus(pendingStatus);
          setActivityPage(1);
        }}
        onReset={() => {
          setPendingSearch("");
          setAppliedSearch("");
          setPendingStatus("All");
          setAppliedStatus("All");
          setActivityPage(1);
        }}
        filterSlot={
          <FilterDropdown
            options={[
              { label: "Status : All", value: "All" },
              { label: "Success", value: "Success", dotColor: "#10b981" },
              { label: "Blocked", value: "Blocked", dotColor: "#f59e0b" },
              { label: "Failed", value: "Failed", dotColor: "#ef4444" },
            ]}
            value={pendingStatus}
            onChange={(val) => setPendingStatus(val)}
            placeholder="Status : All"
          />
        }
        rightSlot={
          <div className="flex items-center gap-3 pr-1">
            <span className="text-xs font-semibold text-slate-500">
              Total Logs :{" "}
              <strong className="text-[#33077C] font-bold">
                {activityTotal}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => void refetchActivityLogs()}
              disabled={isActivityFetching}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="Refresh logs"
            >
              <RotateCcw
                className={`w-3.5 h-3.5 ${isActivityFetching ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {/* Activity Logs Table */}
      {isActivityLoading ? (
        <div className="bg-white rounded-xl border border-slate-200 py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#33077C]" />
          <span>Loading activity logs...</span>
        </div>
      ) : isActivityError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-rose-700 font-medium">
            {getApiErrorMessage(
              activityErrorObj,
              "Failed to load activity logs.",
            )}
          </div>
          <button
            type="button"
            onClick={() => void refetchActivityLogs()}
            className="h-8 px-3 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : activityLogs.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 py-10 text-center space-y-1">
          <History className="w-7 h-7 text-slate-300 mx-auto" />
          <p className="text-xs font-semibold text-slate-600">
            No activity logs found
          </p>
          <p className="text-[11px] text-slate-400">
            Actions across Settings modules will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#33077C] text-[11px] sm:text-[12px] font-bold text-white tracking-wider uppercase">
                  <th className="py-4 px-5 border border-[#33077C]/30 bg-[#33077C] text-white">
                    TIMESTAMP
                  </th>
                  <th className="py-4 px-5 border border-[#33077C]/30 bg-[#33077C] text-white">
                    USER
                  </th>
                  <th className="py-4 px-5 border border-[#33077C]/30 bg-[#33077C] text-white">
                    ACTION
                  </th>
                  <th className="py-4 px-5 border border-[#33077C]/30 bg-[#33077C] text-white">
                    MODULE / TARGET
                  </th>
                  <th className="py-4 px-5 border border-[#33077C]/30 bg-[#33077C] text-white">
                    IP ADDRESS
                  </th>
                  <th className="py-4 px-5 border border-[#33077C]/30 bg-[#33077C] text-white text-center w-28">
                    STATUS
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                {activityLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/70 transition-colors border-b border-slate-100 last:border-0"
                  >
                    <td className="py-3.5 px-5 font-mono text-[11.5px] text-slate-600 font-medium">
                      {log.createdAt
                        ? new Date(log.createdAt).toLocaleString("en-IN")
                        : "—"}
                    </td>
                    <td className="py-3.5 px-5 font-bold text-slate-900 text-xs">
                      {log.userEmail || log.userName || "System"}
                    </td>
                    <td className="py-3.5 px-5 font-semibold text-slate-800 text-xs">
                      {log.action}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600 text-xs font-medium">
                      <span className="inline-block px-2.5 py-1 rounded-md bg-slate-100/90 text-slate-700 text-[11px] font-semibold">
                        {log.module}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[11.5px] text-slate-500">
                      {log.ipAddress || "—"}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold shadow-2xs ${
                          log.status === "Success"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80 ring-1 ring-emerald-500/10"
                            : log.status === "Blocked"
                              ? "bg-amber-50 text-amber-700 border border-amber-200/80 ring-1 ring-amber-500/10"
                              : "bg-rose-50 text-rose-700 border border-rose-200/80 ring-1 ring-rose-500/10"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            log.status === "Success"
                              ? "bg-emerald-500"
                              : log.status === "Blocked"
                                ? "bg-amber-500"
                                : "bg-rose-500"
                          }`}
                        />
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {activityLogsRes?.pagination &&
            activityLogsRes.pagination.totalPages > 1 && (
              <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {activityLogsRes.pagination.page} of{" "}
                  {activityLogsRes.pagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!activityLogsRes.pagination.hasPrevPage}
                    onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={!activityLogsRes.pagination.hasNextPage}
                    onClick={() => setActivityPage((p) => p + 1)}
                    className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
        </div>
      )}
    </div>
  );
};
