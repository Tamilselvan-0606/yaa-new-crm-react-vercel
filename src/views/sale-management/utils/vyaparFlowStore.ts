import { useEffect, useState } from "react";

// ============================================================================
// 1. Vyapar Sale Management Settings (§14)
// ============================================================================

export interface VyaparSaleSettings {
  general: {
    appLanguage: string;
    businessCurrency: string;
    decimalPlaces: number;
    dateFormat: "dd/MM/yyyy" | "MM/dd/yyyy" | "yyyy-MM-dd";
    warnUnsavedChanges: boolean;
    themeMode: "Modern" | "Classic";
    passcodeEnabled: boolean;
    godownStockTransfer: boolean;
    autoBackupDrive: boolean;
    backupReminderDays: number;
    enableEstimate: boolean;
    enableProforma: boolean;
    enableOtherIncome: boolean;
    enableSalePurchaseOrder: boolean;
    enableFixedAssets: boolean;
    enableDeliveryChallan: boolean;
    goodsReturnOnChallan: boolean;
    printAmountOnChallan: boolean;
  };
  transaction: {
    invoiceBillNumber: boolean;
    cashSaleByDefault: boolean;
    billingNameOfParties: boolean;
    poDetailsCustomer: boolean;
    addTimeOnTransactions: boolean;
    inclusiveExclusiveTaxOnRate: boolean;
    displayPurchasePrice: boolean;
    showLast5SalePrice: boolean;
    freeItemQuantity: boolean;
    countColumn: boolean;
    barcodeScanning: boolean;
    txnWiseTax: boolean;
    txnWiseDiscount: boolean;
    roundOffTxnAmount: boolean;
    shareTransactionAs: "Ask me Everytime" | "PDF" | "WhatsApp" | "Image";
    passcodeForEditDelete: boolean;
    discountDuringPayment: boolean;
    linkPaymentsToInvoices: boolean;
    dueDatesAndPaymentTerms: boolean;
    enableInvoicePreview: boolean;
    termsAndConditions: boolean;
    defaultTermsText: string;
    additionalFields: boolean;
    transportationDetails: boolean;
    additionalCharges: boolean;
    showProfitOnSaleInvoice: boolean;
    reverseCharge: boolean;
    stateOfSupply: boolean;
    ewayBillNo: boolean;
    mobilePosDefault: boolean;
    salePrefixEnabled: boolean;
  };
  print: {
    printerType: "Regular" | "Thermal";
    regularPrinterDefault: boolean;
    themeName: string;
    printTextSize: "Small" | "Medium" | "Large";
    pageSize: "A4" | "A5" | "Thermal 3-Inch" | "Thermal 2-Inch";
    orientation: "Portrait" | "Landscape";
    repeatHeaderAllPages: boolean;
    companyName: boolean;
    companyNameTextSize: "Small" | "Medium" | "Large";
    companyLogo: boolean;
    address: boolean;
    email: boolean;
    phoneNumber: boolean;
    gstinOnSale: boolean;
    billOfSupplyForNonTax: boolean;
    extraSpacesTopPdf: number;
    printOriginalDuplicate: boolean;
    totalItemQuantity: boolean;
    amountWithDecimal: boolean;
    receivedAmount: boolean;
    balanceAmount: boolean;
    printPartyCurrentBalance: boolean;
    taxDetails: boolean;
    amountGrouping: boolean;
    amountInWordsFormat: "Indian (1,00,00,000)" | "International (10,000,000)";
    youSaved: boolean;
    printDescription: boolean;
    termsAndConditions: boolean;
    receivedByDetails: boolean;
    deliveredByDetails: boolean;
    signatureText: boolean;
    customSignatureText: string;
    paymentMode: boolean;
    printAcknowledgement: boolean;
  };
  sms: {
    sendToParty: boolean;
    sendCopyToSelf: boolean;
    sendUpdateSms: boolean;
    showPartyBalance: boolean;
    showWebInvoiceLink: boolean;
    autoShareVyaparNetwork: boolean;
    events: {
      sale: boolean;
      purchase: boolean;
      saleReturn: boolean;
      purchaseReturn: boolean;
      estimate: boolean;
      proforma: boolean;
      paymentIn: boolean;
      paymentOut: boolean;
      saleOrder: boolean;
      purchaseOrder: boolean;
      deliveryChallan: boolean;
      cancelledInvoice: boolean;
    };
    customTemplate: string;
  };
  party: {
    gstinNumber: boolean;
    partyGrouping: boolean;
    partyShippingAddress: boolean;
    invitePartiesSelf: boolean;
    loyaltyPoints: boolean;
  };
  reminders: {
    paymentReminderEnabled: boolean;
    paymentReminderDaysBefore: number;
    serviceReminderEnabled: boolean;
    serviceReminderIntervalDays: number;
  };
  companyExtended: {
    phone2: string;
    pincode: string;
    description: string;
    state: string;
    businessType: string;
    businessCategory: string;
    booksBeginningDate: string;
    showGstinOnCard: boolean;
    showBusinessTypeOnCard: boolean;
    showBusinessCategoryOnCard: boolean;
    signatureDataUrl: string;
  };
}

export const DEFAULT_VYAPAR_SETTINGS: VyaparSaleSettings = {
  general: {
    appLanguage: "English",
    businessCurrency: "₹",
    decimalPlaces: 2,
    dateFormat: "dd/MM/yyyy",
    warnUnsavedChanges: true,
    themeMode: "Modern",
    passcodeEnabled: false,
    godownStockTransfer: false,
    autoBackupDrive: false,
    backupReminderDays: 10,
    enableEstimate: true,
    enableProforma: true,
    enableOtherIncome: false,
    enableSalePurchaseOrder: true,
    enableFixedAssets: false,
    enableDeliveryChallan: true,
    goodsReturnOnChallan: true,
    printAmountOnChallan: false,
  },
  transaction: {
    invoiceBillNumber: true,
    cashSaleByDefault: false,
    billingNameOfParties: false,
    poDetailsCustomer: false,
    addTimeOnTransactions: false,
    inclusiveExclusiveTaxOnRate: true,
    displayPurchasePrice: true,
    showLast5SalePrice: false,
    freeItemQuantity: false,
    countColumn: false,
    barcodeScanning: false,
    txnWiseTax: false,
    txnWiseDiscount: false,
    roundOffTxnAmount: true,
    shareTransactionAs: "Ask me Everytime",
    passcodeForEditDelete: false,
    discountDuringPayment: false,
    linkPaymentsToInvoices: true,
    dueDatesAndPaymentTerms: true,
    enableInvoicePreview: true,
    termsAndConditions: true,
    defaultTermsText: "Thanks for doing business with us!",
    additionalFields: false,
    transportationDetails: true,
    additionalCharges: true,
    showProfitOnSaleInvoice: false,
    reverseCharge: false,
    stateOfSupply: true,
    ewayBillNo: false,
    mobilePosDefault: false,
    salePrefixEnabled: false,
  },
  print: {
    printerType: "Regular",
    regularPrinterDefault: true,
    themeName: "Royal Violet (CRM)",
    printTextSize: "Medium",
    pageSize: "A4",
    orientation: "Portrait",
    repeatHeaderAllPages: true,
    companyName: true,
    companyNameTextSize: "Large",
    companyLogo: true,
    address: true,
    email: true,
    phoneNumber: true,
    gstinOnSale: true,
    billOfSupplyForNonTax: false,
    extraSpacesTopPdf: 0,
    printOriginalDuplicate: false,
    totalItemQuantity: true,
    amountWithDecimal: true,
    receivedAmount: true,
    balanceAmount: true,
    printPartyCurrentBalance: false,
    taxDetails: true,
    amountGrouping: true,
    amountInWordsFormat: "Indian (1,00,00,000)",
    youSaved: true,
    printDescription: true,
    termsAndConditions: true,
    receivedByDetails: true,
    deliveredByDetails: true,
    signatureText: true,
    customSignatureText: "Authorised Signatory",
    paymentMode: false,
    printAcknowledgement: false,
  },
  sms: {
    sendToParty: true,
    sendCopyToSelf: false,
    sendUpdateSms: false,
    showPartyBalance: false,
    showWebInvoiceLink: true,
    autoShareVyaparNetwork: false,
    events: {
      sale: true,
      purchase: true,
      saleReturn: true,
      purchaseReturn: true,
      estimate: false,
      proforma: false,
      paymentIn: true,
      paymentOut: true,
      saleOrder: true,
      purchaseOrder: false,
      deliveryChallan: false,
      cancelledInvoice: true,
    },
    customTemplate:
      "Dear {partyName}, your {docType} #{docNo} of ₹{amount} dated {date} has been recorded. Balance Due: ₹{balance}. Thank you, {companyName}.",
  },
  party: {
    gstinNumber: true,
    partyGrouping: false,
    partyShippingAddress: false,
    invitePartiesSelf: true,
    loyaltyPoints: false,
  },
  reminders: {
    paymentReminderEnabled: true,
    paymentReminderDaysBefore: 3,
    serviceReminderEnabled: false,
    serviceReminderIntervalDays: 90,
  },
  companyExtended: {
    phone2: "",
    pincode: "",
    description: "",
    state: "33-Tamil Nadu",
    businessType: "Retail / Wholesale",
    businessCategory: "General Trading",
    booksBeginningDate: `${new Date().getFullYear()}-04-01`,
    showGstinOnCard: true,
    showBusinessTypeOnCard: true,
    showBusinessCategoryOnCard: true,
    signatureDataUrl: "",
  },
};

const SETTINGS_KEY = "yaa_crm_vyapar_settings_v1";
const SETTINGS_EVENT = "yaa-vyapar-settings-changed";

export function loadVyaparSettings(): VyaparSaleSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_VYAPAR_SETTINGS;
    const p = JSON.parse(raw);
    return {
      general: { ...DEFAULT_VYAPAR_SETTINGS.general, ...(p?.general || {}) },
      transaction: {
        ...DEFAULT_VYAPAR_SETTINGS.transaction,
        ...(p?.transaction || {}),
      },
      print: { ...DEFAULT_VYAPAR_SETTINGS.print, ...(p?.print || {}) },
      sms: {
        ...DEFAULT_VYAPAR_SETTINGS.sms,
        ...(p?.sms || {}),
        events: {
          ...DEFAULT_VYAPAR_SETTINGS.sms.events,
          ...(p?.sms?.events || {}),
        },
      },
      party: { ...DEFAULT_VYAPAR_SETTINGS.party, ...(p?.party || {}) },
      reminders: {
        ...DEFAULT_VYAPAR_SETTINGS.reminders,
        ...(p?.reminders || {}),
      },
      companyExtended: {
        ...DEFAULT_VYAPAR_SETTINGS.companyExtended,
        ...(p?.companyExtended || {}),
      },
    };
  } catch {
    return DEFAULT_VYAPAR_SETTINGS;
  }
}

export function saveVyaparSettings(next: VyaparSaleSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
  } catch {
    // ignore storage errors
  }
}

export function useVyaparSettings(): [
  VyaparSaleSettings,
  (
    updater:
      | VyaparSaleSettings
      | ((prev: VyaparSaleSettings) => VyaparSaleSettings),
  ) => void,
] {
  const [settings, setSettings] = useState<VyaparSaleSettings>(() =>
    loadVyaparSettings(),
  );

  useEffect(() => {
    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<VyaparSaleSettings>).detail;
      setSettings(detail || loadVyaparSettings());
    };
    window.addEventListener(SETTINGS_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const update = (
    updater:
      | VyaparSaleSettings
      | ((prev: VyaparSaleSettings) => VyaparSaleSettings),
  ) => {
    const next =
      typeof updater === "function" ? updater(loadVyaparSettings()) : updater;
    saveVyaparSettings(next);
    setSettings(next);
  };

  return [settings, update];
}

// ============================================================================
// 2. Generic local persisted collection helper (Cash Adjustments, Cheques, Loans, P2P, Recycle Bin, Online Store)
// ============================================================================

export function usePersistedList<T>(key: string, fallback: T[]) {
  const [items, setItems] = useState<T[]>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  });

  const updateItems = (updater: T[] | ((prev: T[]) => T[])) => {
    setItems((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  return [items, updateItems] as const;
}

export interface CashAdjustmentEntry {
  id: string;
  date: string;
  type: "Add Cash" | "Reduce Cash" | "Deposit to Bank" | "Withdraw from Bank";
  amount: number;
  bankAccountId?: string;
  bankName?: string;
  note?: string;
  reversalOfId?: string;
  reversedById?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface RecycleBinEntry {
  id: string;
  module:
    | "Sale Invoice"
    | "Sale Order"
    | "Delivery Challan"
    | "Estimate"
    | "Proforma"
    | "Product"
    | "Customer";
  title: string;
  subtitle?: string;
  amount?: number;
  deletedAt: string;
  payload?: any;
}

export const VYAPAR_STORAGE_KEYS = {
  RECYCLE_BIN: "yaa_crm_recycle_bin_v1",
};

export function pushToRecycleBin(entry: Omit<RecycleBinEntry, "id" | "deletedAt">) {
  try {
    const raw = window.localStorage.getItem(VYAPAR_STORAGE_KEYS.RECYCLE_BIN);
    const list: RecycleBinEntry[] = raw ? JSON.parse(raw) : [];
    const next: RecycleBinEntry[] = [
      {
        ...entry,
        id: `rb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        deletedAt: new Date().toISOString(),
      },
      ...list,
    ].slice(0, 100);
    window.localStorage.setItem(
      VYAPAR_STORAGE_KEYS.RECYCLE_BIN,
      JSON.stringify(next),
    );
  } catch {
    // ignore storage errors
  }
}
