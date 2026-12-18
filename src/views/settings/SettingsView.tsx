import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Hash,
  History,
  MessageSquare,
  Package,
  Percent,
  ShieldCheck,
  Sliders,
  User,
  Users,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useActiveOrgType } from "../../hooks/useActiveOrgType";
import {
  firmApi,
  FirmItem,
  mapApiFirmToFirmItem,
} from "../../api/commerce/firmApi";
import { useGetGeneralSettingsQuery } from "../../api/platform/generalSettingsApi";
import { NumberingPrefixPanel } from "./NumberingPrefixPanel";
import { GeneralSettingsPanel } from "./GeneralSettingsPanel";
import { AccountSettingsPanel } from "./AccountSettingsPanel";
import { ItemSettingsTabPanel } from "./ItemSettingsTabPanel";
import { RolePermissionsPanel } from "./RolePermissionsPanel";
import { StaffSettingsPanel } from "./StaffSettingsPanel";
import { TaxesGstPanel } from "./TaxesGstPanel";
import { WhatsAppIntegrationPanel } from "./WhatsAppIntegrationPanel";
import { ActivityLogsPanel } from "./ActivityLogsPanel";
import type { SettingsSuite } from "../../api/platform/settingsSuite";
import { SettingsTabId } from "./settingsTypes";

const VALID_SETTINGS_TABS: SettingsTabId[] = [
  "general",
  "account",
  "item_settings",
  "permission",
  "staff",
  "taxes_gst",
  "numbering_prefix",
  "whatsapp_integration",
  "activity_logs",
];

const PLATFORM_ADMIN_SETTINGS_TABS: SettingsTabId[] = [
  "account",
  "permission",
  "numbering_prefix",
  "whatsapp_integration",
  "activity_logs",
];

const CLIENT_MANAGEMENT_SETTINGS_TABS: SettingsTabId[] = [
  "account",
  "permission",
  "staff",
  "numbering_prefix",
  "whatsapp_integration",
  "activity_logs",
];

interface SidebarSection {
  groupTitle: string;
  items: {
    id: SettingsTabId;
    label: string;
    icon: React.ComponentType<any>;
  }[];
}

const SETTINGS_SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    groupTitle: "GENERAL",
    items: [
      { id: "general", label: "General", icon: Sliders },
      { id: "account", label: "Account", icon: User },
      { id: "permission", label: "Permission", icon: ShieldCheck },
      { id: "staff", label: "Staff", icon: Users },
    ],
  },
  {
    groupTitle: "DOCUMENTS & BILLING",
    items: [
      { id: "item_settings", label: "Item", icon: Package },
      { id: "taxes_gst", label: "Taxes & GST", icon: Percent },
      { id: "numbering_prefix", label: "Numbering & Prefix", icon: Hash },
    ],
  },
  {
    groupTitle: "INTEGRATIONS & COMMUNICATIONS",
    items: [
      {
        id: "whatsapp_integration",
        label: "WhatsApp Integration",
        icon: MessageSquare,
      },
    ],
  },
  {
    groupTitle: "AUDIT & LOGS",
    items: [{ id: "activity_logs", label: "Activity Logs", icon: History }],
  },
];

export const SettingsView: React.FC = () => {
  const { currentUser, isAdmin, isSuperAdmin, isOrgSuperAdmin } = useAuth();
  const { isClientManagement } = useActiveOrgType();
  const isPlatformAdmin = Boolean(
    (isSuperAdmin || currentUser?.isPlatformAdmin) && !isOrgSuperAdmin,
  );
  const settingsSuite: SettingsSuite = isPlatformAdmin
    ? "PLATFORM"
    : isClientManagement
      ? "CLIENT_MANAGEMENT"
      : "SALES_MANAGEMENT";

  // Platform Admin sees the 5-tab settings surface; Organization / Sub-Organization / Branch
  // logins add Staff in Client Management and retain the full 9-tab settings in Sale Management.
  const isCoreSettingsOnly = isPlatformAdmin || isClientManagement;
  const canManageSettings = Boolean(isAdmin || isSuperAdmin || isPlatformAdmin);
  const location = useLocation();

  const allowedTabs = isPlatformAdmin
    ? PLATFORM_ADMIN_SETTINGS_TABS
    : isClientManagement
    ? CLIENT_MANAGEMENT_SETTINGS_TABS
    : VALID_SETTINGS_TABS;

  const visibleSidebarSections = useMemo(
    () =>
      SETTINGS_SIDEBAR_SECTIONS.map((section) => ({
        ...section,
        items: section.items.filter((item) => allowedTabs.includes(item.id)),
      })).filter((section) => section.items.length > 0),
    [allowedTabs],
  );

  const { data: generalSettingsRes } = useGetGeneralSettingsQuery(undefined, {
    skip: isCoreSettingsOnly,
  });

  const [superAdminTab, setSuperAdminTab] = useState<SettingsTabId>(() => {
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam && allowedTabs.includes(tabParam as SettingsTabId)) {
      return tabParam as SettingsTabId;
    }
    return allowedTabs[0];
  });

  useEffect(() => {
    const tabParam = new URLSearchParams(location.search).get("tab");
    if (tabParam === "transaction") {
      setSuperAdminTab(allowedTabs[0]);
      return;
    }
    if (tabParam && allowedTabs.includes(tabParam as SettingsTabId)) {
      setSuperAdminTab(tabParam as SettingsTabId);
      return;
    }
    if (!allowedTabs.includes(superAdminTab)) {
      setSuperAdminTab(allowedTabs[0]);
    }
  }, [location.search, allowedTabs, superAdminTab]);

  const [firmsList, setFirmsList] = useState<FirmItem[]>([]);
  const [firmsLoading, setFirmsLoading] = useState(false);
  const [firmsError, setFirmsError] = useState<string | null>(null);
  const numberingSaveRef = useRef<(() => Promise<void>) | null>(null);

  const loadFirms = useCallback(async () => {
    setFirmsLoading(true);
    setFirmsError(null);
    try {
      const res = await firmApi.getFirms({ pagination_required: "false" });
      const mapped = Array.isArray(res?.data)
        ? res.data.map(mapApiFirmToFirmItem)
        : [];
      setFirmsList(mapped);
    } catch (err: any) {
      setFirmsError(err?.message || "Failed to load firms");
      setFirmsList([]);
    } finally {
      setFirmsLoading(false);
    }
  }, []);

  const activeTab: SettingsTabId = allowedTabs.includes(superAdminTab)
    ? superAdminTab
    : allowedTabs[0];

  useEffect(() => {
    if (
      !isCoreSettingsOnly &&
      canManageSettings &&
      (activeTab === "general" || activeTab === "numbering_prefix")
    ) {
      void loadFirms();
    }
  }, [isCoreSettingsOnly, canManageSettings, activeTab, loadFirms]);

  if (!canManageSettings) {
    return (
      <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
        <h3 className="text-sm font-bold text-slate-800">Restricted Access</h3>
        <p className="text-xs text-slate-500 mt-1">
          System settings and administration are reserved for Admins.
        </p>
      </div>
    );
  }

  const pageTitle = isSuperAdmin
    ? "Super Admin Settings"
    : "Settings & Configuration";
  const pageSubtitle = isSuperAdmin
    ? "Configure platform parameters, branding themes, security protocols, roles and administration staff."
    : "Configure system parameters, branding themes, account credentials, permissions and staff members.";

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
              <Sliders className="w-4.5 h-4.5" />
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              {pageTitle}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {pageSubtitle}
          </p>
        </div>
      </div>

      {/* Unified Single Card Container */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[680px]">
          {/* Left Settings Sidebar */}
          <div className="lg:col-span-3 xl:col-span-3 2xl:col-span-2 p-3 sm:p-3.5 border-b lg:border-b-0 lg:border-r border-slate-200/80 space-y-3.5 bg-slate-50/40">
            {visibleSidebarSections.map((section, idx) => (
              <div
                key={section.groupTitle}
                className={
                  idx > 0 ? "pt-2.5 border-t border-slate-200/60" : ""
                }
              >
                <div className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {section.groupTitle}
                </div>
                <div className="space-y-1 mt-1">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSuperAdminTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                          isActive
                            ? "bg-[#33077C] text-white shadow-sm shadow-[#33077C]/15 font-bold"
                            : "text-slate-700 hover:bg-slate-100/80 hover:text-slate-900 font-semibold"
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-white text-slate-600 border border-slate-200/60 shadow-2xs"
                          }`}
                        >
                          <Icon className="w-4 h-4 stroke-[2]" />
                        </div>
                        <span className="text-[13px] sm:text-[13.5px] font-semibold truncate leading-tight">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Right Content Area */}
          <div className="lg:col-span-9 xl:col-span-9 2xl:col-span-10 p-3 sm:p-5 lg:p-6 space-y-6 min-w-0">
            {activeTab === "general" && (
              <GeneralSettingsPanel
                firms={firmsList}
                firmsLoading={firmsLoading}
                generalSettingsRes={generalSettingsRes}
              />
            )}

            {activeTab === "account" && <AccountSettingsPanel />}

            {activeTab === "item_settings" && <ItemSettingsTabPanel />}

            {activeTab === "permission" && (
              <RolePermissionsPanel
                suite={settingsSuite}
                isPlatformAdmin={isPlatformAdmin}
              />
            )}

            {activeTab === "staff" && (
              <StaffSettingsPanel suite={settingsSuite} />
            )}

            {activeTab === "taxes_gst" && <TaxesGstPanel />}

            {activeTab === "numbering_prefix" && (
              <NumberingPrefixPanel
                isAdmin={canManageSettings}
                hideFirmAndModulePrefixes={isCoreSettingsOnly}
                suite={settingsSuite}
                isPlatformAdmin={isPlatformAdmin}
                firms={firmsList}
                firmsLoading={firmsLoading}
                firmsError={firmsError}
                onRetryFirms={() => void loadFirms()}
                saveHandlerRef={numberingSaveRef}
              />
            )}

            {activeTab === "whatsapp_integration" && (
              <WhatsAppIntegrationPanel />
            )}

            {activeTab === "activity_logs" && (
              <ActivityLogsPanel
                suite={settingsSuite}
                isPlatformAdmin={isPlatformAdmin}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsView;
