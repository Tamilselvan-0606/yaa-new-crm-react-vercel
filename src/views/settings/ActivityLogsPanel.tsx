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
import { Pagination } from "../../components/common/Pagination";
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
  const [pageSize, setPageSize] = useState(5);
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
      limit: pageSize,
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
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary-text flex items-center justify-center font-bold shrink-0">
            <History className="w-5 h-5 text-primary-text" />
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
      {isActivityError ? (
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
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-slate-200 min-w-[820px]">
                <thead>
                  <tr className="bg-primary text-[11px] sm:text-[12px] font-bold text-white tracking-wider uppercase">
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white">
                      TIMESTAMP
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white">
                      USER
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white">
                      ACTION
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white">
                      MODULE / TARGET
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white">
                      IP ADDRESS
                    </th>
                    <th className="py-4 px-5 border border-primary/30 bg-primary text-white text-center w-32">
                      STATUS
                    </th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {isActivityLoading ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-16 text-center text-slate-500 border border-slate-200"
                      >
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Loader2 className="w-5 h-5 animate-spin text-[#33077C]" />
                          <span className="text-xs font-semibold text-slate-500">
                            Loading activity logs...
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : activityLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-14 text-center text-slate-400 border border-slate-200"
                      >
                        <div className="space-y-1">
                          <History className="w-7 h-7 text-slate-300 mx-auto" />
                          <p className="text-xs font-semibold text-slate-600">
                            No activity logs found
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Actions across Settings modules will appear here.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    activityLogs.map((log) => {
                      const rawTimestamp = log.timestamp || log.createdAt;
                      const formattedTimestamp = rawTimestamp
                        ? (() => {
                            const d = new Date(rawTimestamp);
                            return isNaN(d.getTime())
                              ? rawTimestamp
                              : d.toLocaleString("en-IN");
                          })()
                        : "—";
                      const resolvedUser =
                        typeof log.user === "string"
                          ? log.user
                          : log.user?.email || log.user?.name || "";
                      const displayUser =
                        resolvedUser || log.userEmail || log.userName || "System";
                      const displayModule = log.moduleTarget || log.module || "—";

                      return (
                        <tr
                          key={log.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-4 px-5 border border-slate-200 font-mono text-[12px] text-slate-600 font-medium whitespace-nowrap">
                            {formattedTimestamp}
                          </td>
                          <td className="py-4 px-5 border border-slate-200 font-bold text-slate-900 text-xs">
                            {displayUser}
                          </td>
                          <td className="py-4 px-5 border border-slate-200 font-semibold text-slate-800 text-xs">
                            {log.action || "—"}
                          </td>
                          <td className="py-4 px-5 border border-slate-200 text-slate-600 text-xs font-medium">
                            <span className="inline-block px-2.5 py-1 rounded-md bg-slate-100/90 text-slate-700 text-[11px] font-semibold">
                              {displayModule}
                            </span>
                          </td>
                          <td className="py-4 px-5 border border-slate-200 font-mono text-[12px] text-slate-500">
                            {log.ipAddress || "—"}
                          </td>
                          <td className="py-4 px-5 border border-slate-200 text-center">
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
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            total={activityTotal}
            currentPage={activityPage}
            pageSize={pageSize}
            onPageChange={(page) => setActivityPage(page)}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setActivityPage(1);
            }}
          />
        </>
      )}
    </div>
  );
};
