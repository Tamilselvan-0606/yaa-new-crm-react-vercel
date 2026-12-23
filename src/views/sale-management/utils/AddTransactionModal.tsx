import React from "react";
import { useNavigate } from "react-router-dom";
import {
  CreditCard,
  FileSpreadsheet,
  FileText,
  Package,
  Receipt,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Wallet,
} from "lucide-react";
import { Modal } from "../../../components/common/Modal";

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional customer pre-fill when launched from Party Details (§5.2) */
  customerContext?: {
    id: string;
    name: string;
    company?: string;
    phone?: string;
    email?: string;
    billingAddress?: string;
  } | null;
}

interface TxnOption {
  label: string;
  sub: string;
  path: string;
  icon: React.FC<{ className?: string }>;
  tone: string;
}

const SALE_OPTIONS: TxnOption[] = [
  {
    label: "Sale Invoice",
    sub: "Create tax or cash bill",
    path: "/sale-management/sales/sale",
    icon: ShoppingCart,
    tone: "bg-purple-50 text-primary-text border-purple-200/80",
  },
  {
    label: "Payment-In",
    sub: "Record customer receipt",
    path: "/sale-management/sales/payment-in",
    icon: CreditCard,
    tone: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  },
  {
    label: "Sale Return (Cr. Note)",
    sub: "Process goods return",
    path: "/sale-management/sales/return",
    icon: RotateCcw,
    tone: "bg-rose-50 text-rose-700 border-rose-200/80",
  },
  {
    label: "Estimate / Quotation",
    sub: "Send price quote",
    path: "/sale-management/sales/quotation",
    icon: FileSpreadsheet,
    tone: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  },
  {
    label: "Proforma Invoice",
    sub: "Proforma request bill",
    path: "/sale-management/sales/proforma",
    icon: FileText,
    tone: "bg-violet-50 text-violet-700 border-violet-200/80",
  },
  {
    label: "Sale Order",
    sub: "Book customer order",
    path: "/sale-management/sales/sale-order",
    icon: ShoppingBag,
    tone: "bg-amber-50 text-amber-700 border-amber-200/80",
  },
  {
    label: "Delivery Challan",
    sub: "Dispatch goods note",
    path: "/sale-management/sales/delivery-challan",
    icon: Truck,
    tone: "bg-sky-50 text-sky-700 border-sky-200/80",
  },
];

const PURCHASE_OPTIONS: TxnOption[] = [
  {
    label: "Purchase Bill",
    sub: "Record vendor purchase",
    path: "/sale-management/purchase/purchase",
    icon: ShoppingBag,
    tone: "bg-slate-50 text-slate-700 border-slate-200",
  },
  {
    label: "Payment-Out",
    sub: "Pay supplier / vendor",
    path: "/sale-management/purchase/payment-out",
    icon: Wallet,
    tone: "bg-amber-50 text-amber-700 border-amber-200/80",
  },
  {
    label: "Purchase Return (Dr. Note)",
    sub: "Return to supplier",
    path: "/sale-management/purchase/return",
    icon: RotateCcw,
    tone: "bg-rose-50 text-rose-700 border-rose-200/80",
  },
  {
    label: "Purchase Order / Req",
    sub: "Raise stock request",
    path: "/sale-management/purchase/request",
    icon: Package,
    tone: "bg-purple-50 text-primary-text border-purple-200/80",
  },
];

const OTHER_OPTIONS: TxnOption[] = [
  {
    label: "Expenses",
    sub: "Log indirect / operating cost",
    path: "/sale-management/purchase/expense",
    icon: Receipt,
    tone: "bg-orange-50 text-orange-700 border-orange-200/80",
  },
];

/**
 * Vyapar "Add Transaction" sheet (§6.1) grouping Sale, Purchase, and Other transactions.
 */
export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  isOpen,
  onClose,
  customerContext,
}) => {
  const navigate = useNavigate();

  const handlePick = (opt: TxnOption) => {
    onClose();
    if (customerContext && opt.path.startsWith("/sale-management/sales/")) {
      navigate(
        `${opt.path}?customerId=${encodeURIComponent(customerContext.id)}`,
        { state: { preselectedCustomer: customerContext } },
      );
      return;
    }
    navigate(opt.path);
  };

  const renderGroup = (title: string, items: TxnOption[]) => (
    <div className="space-y-2.5">
      <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
        {title}
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
        {items.map((opt) => {
          const Icon = opt.icon;
          return (
            <button
              key={opt.label}
              type="button"
              onClick={() => handlePick(opt)}
              className="flex items-start gap-3 p-3 rounded-xl border border-slate-200/90 hover:border-primary/40 hover:bg-purple-50/40 bg-white text-left transition-all cursor-pointer group"
            >
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${opt.tone}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 group-hover:text-primary-text truncate">
                  {opt.label}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                  {opt.sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Transaction"
      subtitle={
        customerContext
          ? `Quick-create transaction for ${customerContext.name}`
          : "Choose a Sale, Purchase, or Other transaction type"
      }
      headerGradient
      maxWidth="3xl"
      closeOnEscape
    >
      <div className="space-y-5">
        {renderGroup("Sale Transactions", SALE_OPTIONS)}
        {renderGroup("Purchase Transactions", PURCHASE_OPTIONS)}
        {renderGroup("Other Transactions", OTHER_OPTIONS)}
      </div>
    </Modal>
  );
};
