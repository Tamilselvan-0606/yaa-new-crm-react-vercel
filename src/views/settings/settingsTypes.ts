export type SettingsTabId =
  | "general"
  | "account"
  | "item_settings"
  | "permission"
  | "staff"
  | "taxes_gst"
  | "numbering_prefix"
  | "whatsapp_integration"
  | "activity_logs";

export type StandardSettingsTabId = "account" | "company" | "reminders" | "backup";

export interface RolePermissionActions {
  add: boolean;
  view: boolean;
  edit: boolean;
  delete: boolean;
  approval: boolean;
}

export interface ModulePermissionItem {
  moduleId: string;
  moduleName: string;
  isSubModule?: boolean;
  parentModuleId?: string;
  actions: RolePermissionActions;
}

export interface RoleRecord {
  id: string;
  serialNo: string;
  roleName: string;
  type: "Custom" | "System";
  createdOn: string;
  status: "Active" | "Inactive";
  adminAccess: boolean;
  modulePermissions: ModulePermissionItem[];
}

export interface SystemModuleDef {
  id: string;
  name: string;
  subModules?: { id: string; name: string }[];
}

export const systemModuleCatalog: SystemModuleDef[] = [
  {
    id: "dashboard",
    name: "DASHBOARD",
  },
  {
    id: "organizations",
    name: "ORGANIZATIONS & SUB-ORGANIZATIONS",
    subModules: [
      { id: "org_directory", name: "Organizations List" },
      { id: "sub_organizations", name: "Sub Organizations" },
    ],
  },
  {
    id: "branches",
    name: "BRANCHES & LOCATIONS",
  },
  {
    id: "products",
    name: "PRODUCTS & ITEMS",
    subModules: [
      { id: "prod_items", name: "Products Catalog" },
      { id: "prod_categories", name: "Categories" },
      { id: "prod_subcategories", name: "Subcategories" },
      { id: "prod_stock", name: "Stock Summary & Inventory" },
    ],
  },
  {
    id: "leads",
    name: "CLIENTS & LEADS (ERP)",
    subModules: [
      { id: "leads_pipeline", name: "Leads & Inquiries" },
      { id: "clients_customers", name: "Customers & Clients" },
      { id: "suppliers_parties", name: "Suppliers & Vendors" },
    ],
  },
  {
    id: "quotes",
    name: "QUOTATIONS & ESTIMATES",
  },
  {
    id: "proforma",
    name: "PROFORMA INVOICES",
    subModules: [
      { id: "proforma_create", name: "New Proforma Invoice" },
      { id: "proforma_list", name: "Proforma Invoices List" },
    ],
  },
  {
    id: "invoices",
    name: "INVOICES & BILLING",
    subModules: [
      { id: "sales_new_invoice", name: "Create New Invoice" },
      { id: "sales_invoices_list", name: "Sales Invoices List" },
      { id: "sales_returns_credit", name: "Sales Return (Credit Note)" },
    ],
  },
  {
    id: "work_mgmt",
    name: "WORK MANAGEMENT",
    subModules: [
      { id: "content_planner", name: "Content Planner" },
      { id: "today_tasks", name: "Today's Tasks" },
    ],
  },
  {
    id: "payments",
    name: "PAYMENTS & RECEIPTS",
  },
  {
    id: "subscriptions",
    name: "SUBSCRIPTIONS & PLANS",
    subModules: [
      { id: "subscription_plans", name: "Subscription Plans" },
      { id: "org_subscriptions", name: "Organization Subscriptions" },
    ],
  },
  {
    id: "reminders",
    name: "REMINDERS & NOTIFICATIONS",
  },
  {
    id: "reports",
    name: "REPORTS & ANALYTICS",
    subModules: [
      { id: "rep_sales_gst", name: "Sales & GST Reports" },
      { id: "rep_inventory", name: "Stock & Inventory Reports" },
      { id: "rep_financial", name: "Financial Statements" },
    ],
  },
  {
    id: "sale_management",
    name: "SALE MANAGEMENT (ERP & PURCHASE)",
    subModules: [
      { id: "sm_sales_hub", name: "Sales Hub & Orders" },
      { id: "sm_purchase_bills", name: "Purchase Bills & PO" },
      { id: "sm_purchase_returns", name: "Purchase Return (Debit Note)" },
    ],
  },
  {
    id: "pending_dues",
    name: "PENDING DUES & AGING",
  },
  {
    id: "system_settings",
    name: "SYSTEM SETTINGS",
    subModules: [
      { id: "set_general", name: "General Platform Settings" },
      { id: "set_theme", name: "Theme & Branding Colors" },
      { id: "set_security", name: "Account & Security Protocols" },
      { id: "set_staff_roles", name: "Staff & Roles Management" },
    ],
  },
];

export const generateFullModulePermissionsList = (
  allEnabled = true,
): ModulePermissionItem[] => {
  const list: ModulePermissionItem[] = [];
  systemModuleCatalog.forEach((mod) => {
    list.push({
      moduleId: mod.id,
      moduleName: mod.name,
      isSubModule: false,
      actions: {
        add: allEnabled,
        view: allEnabled,
        edit: allEnabled,
        delete: allEnabled,
        approval: allEnabled,
      },
    });

    if (mod.subModules && mod.subModules.length > 0) {
      mod.subModules.forEach((sub) => {
        list.push({
          moduleId: sub.id,
          moduleName: sub.name,
          isSubModule: true,
          parentModuleId: mod.id,
          actions: {
            add: allEnabled,
            view: allEnabled,
            edit: allEnabled,
            delete: allEnabled,
            approval: allEnabled,
          },
        });
      });
    }
  });
  return list;
};

export const defaultRoleRecords: RoleRecord[] = [
  {
    id: "role-1",
    serialNo: "YC-YAA-005",
    roleName: "CEO",
    type: "Custom",
    createdOn: "9/21/2026",
    status: "Active",
    adminAccess: true,
    modulePermissions: generateFullModulePermissionsList(true),
  },
  {
    id: "role-2",
    serialNo: "YC-004",
    roleName: "Staff",
    type: "Custom",
    createdOn: "9/10/2026",
    status: "Active",
    adminAccess: false,
    modulePermissions: generateFullModulePermissionsList(false).map((item) => {
      const allowed = [
        "dashboard",
        "products",
        "prod_items",
        "leads",
        "leads_pipeline",
        "clients_customers",
        "quotes",
        "invoices",
        "sales_invoices_list",
        "reminders",
        "pending_dues",
      ].includes(item.moduleId);
      return {
        ...item,
        actions: {
          add: allowed,
          view: allowed,
          edit: false,
          delete: false,
          approval: false,
        },
      };
    }),
  },
  {
    id: "role-3",
    serialNo: "YC-003",
    roleName: "Branch Manager",
    type: "Custom",
    createdOn: "9/05/2026",
    status: "Active",
    adminAccess: true,
    modulePermissions: generateFullModulePermissionsList(false).map((item) => {
      const excluded = [
        "organizations",
        "org_directory",
        "sub_organizations",
        "subscriptions",
        "subscription_plans",
        "org_subscriptions",
        "system_settings",
        "set_general",
        "set_theme",
        "set_security",
        "set_staff_roles",
      ].includes(item.moduleId);
      return {
        ...item,
        actions: {
          add: !excluded,
          view: !excluded,
          edit: !excluded,
          delete: false,
          approval: !excluded,
        },
      };
    }),
  },
];
