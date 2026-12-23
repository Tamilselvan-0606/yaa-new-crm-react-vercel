import React from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  History,
  Printer,
  User,
  X,
} from "lucide-react";
import { formatDate } from "../../utils/dateUtils";
import type { SaleTransaction } from "../../../../store/useSalesManagementStore";
import type { CompanyDocumentProfile } from "../../../../hooks/useCompanyDocumentProfile";
import { Modal } from "../../../../components/common/Modal";
import {
  formatDocumentDiscountCell,
  formatDocumentTaxCell,
} from "../../../../utils/printUtils";
import { useItemSettings } from "../../inventory/ItemSettingsModal";

interface InvoiceDetailModalProps {
  sale: SaleTransaction | null;
  isOpen: boolean;
  isDownloadingPdf: boolean;
  companyProfile?: CompanyDocumentProfile;
  firmDisplayName?: string;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onPrint: (sale: SaleTransaction) => void | Promise<void>;
  onDownload: (sale: SaleTransaction) => void | Promise<void>;
}

/** Full invoice view with printable breakdown and payment summary. */
export const InvoiceDetailModal: React.FC<InvoiceDetailModalProps> = ({
  sale,
  isOpen,
  isDownloadingPdf,
  companyProfile,
  firmDisplayName,
  onClose,
  onNavigate,
  onPrint,
  onDownload,
}) => {
  const [itemSettings] = useItemSettings();
  if (!sale) return null;
  const headerName = companyProfile?.companyName || sale.firmName || "";
  const headerSubtitle = companyProfile?.companySubtitle || "";
  const headerAddress = companyProfile?.companyAddress || "";
  const headerGstin = companyProfile?.companyGstin || "";
  const headerPhone = companyProfile?.companyPhone || "";
  const headerEmail = companyProfile?.companyEmail || "";
  const headerContactParts = [
    headerGstin ? `GSTIN: ${headerGstin}` : "",
    headerPhone ? `Phone: ${headerPhone}` : "",
    headerEmail ? `Email: ${headerEmail}` : "",
  ].filter(Boolean);
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => onClose()}
      title={`Sales Invoice: ${sale.invoiceNo}`}
      subtitle="View full invoice details and printable breakdown"
      maxWidth="4xl"
      headerGradient={true}
      showBackIcon={true}
      hideCloseButton={true}
      onBack={() => onClose()}
    >
      <div className="space-y-6 pt-2" id="printable-invoice">
        {/* Top Toolbar */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>{sale.paymentStatus}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-primary-text border border-purple-200 text-xs font-bold shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
              <span>{sale.saleStatus}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate("/sale-management/sales/customer");
              }}
              className="h-9 px-3.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
            >
              <User className="w-3.5 h-3.5 text-primary-text" />
              <span>View Customer</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (sale) {
                  onPrint(sale);
                } else {
                  window.print();
                }
              }}
              className="h-9 px-3.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Invoice</span>
            </button>
            <button
              type="button"
              disabled={isDownloadingPdf}
              onClick={() => {
                if (sale) {
                  onDownload(sale);
                }
              }}
              className="h-9 px-3.5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-status-orange" />
              <span>Download Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate("/sale-management/sales/return");
              }}
              className="h-9 px-3.5 rounded-xl bg-primary hover:bg-primary text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <span>Create Return</span>
            </button>
          </div>
        </div>

        {/* Printable Invoice Header */}
        <div className="flex justify-between items-start gap-4">
          <div>
            {headerName && (
              <h2 className="text-xl font-black text-primary-text tracking-tight">
                {headerName}
              </h2>
            )}
            {headerSubtitle && (
              <p className="text-xs text-slate-500 mt-0.5 font-medium">
                {headerSubtitle}
              </p>
            )}
            {headerAddress && (
              <p className="text-xs text-slate-500 mt-0.5">
                {headerAddress}
              </p>
            )}
            {headerContactParts.length > 0 && (
              <p className="text-xs text-slate-500 mt-0.5">
                {headerContactParts.join(" | ")}
              </p>
            )}
            {firmDisplayName && (
              <div className="mt-1.5">
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-purple-50 text-primary-text border border-purple-200 text-[11px] font-bold">
                  Firm: {firmDisplayName}
                </span>
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-base font-extrabold text-primary-text">
              {sale.invoiceNo}
            </div>
            {sale.salesInvoiceManualNo && (
              <div className="text-xs text-slate-600 font-semibold">
                Invoice No: {sale.salesInvoiceManualNo}
              </div>
            )}
            <div className="text-xs text-slate-500 mt-1 font-medium">
              Date: {formatDate(sale.saleDate)}
            </div>
            <div className="text-xs text-slate-500">
              Due: {formatDate(sale.dueDate)}
            </div>
          </div>
        </div>

        {/* Bill To & Ship To */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
          <div>
            <span className="font-bold text-slate-400 uppercase text-[10px] tracking-wider block mb-1">
              Billed To:
            </span>
            <div className="font-bold text-slate-900 text-sm">
              {sale.customerName}
            </div>
            {sale.customerCompany && (
              <div className="font-semibold text-slate-700">
                {sale.customerCompany}
              </div>
            )}
            <div className="text-slate-600 mt-1 whitespace-pre-line">
              {sale.billingAddress}
            </div>
            {sale.customerPhone && (
              <div className="text-slate-500 mt-1">
                Phone: {sale.customerPhone}
              </div>
            )}
          </div>

          <div>
            <span className="font-bold text-slate-400 uppercase text-[10px] tracking-wider block mb-1">
              Shipped To:
            </span>
            <div className="text-slate-600 whitespace-pre-line">
              {sale.shippingAddress}
            </div>
            <div className="mt-2 text-slate-500">
              <span className="font-semibold">Salesperson:</span>{" "}
              {sale.salesperson}
            </div>
            <div className="text-slate-500">
              <span className="font-semibold">Terms:</span>{" "}
              {sale.paymentTerms}
            </div>
          </div>
        </div>

        {/* Items Table */}
        <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs shadow-2xs">
          <div className="overflow-x-auto max-w-full">
            <table className="w-full text-left min-w-[620px]">
              <thead>
                <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200 text-[11px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Product / Description</th>
                  <th className="py-2.5 px-3 text-center">Batch No</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Discount (₹)</th>
                  <th className="py-2.5 px-3 text-right">GST (₹)</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sale.items.map((it, idx) => (
                  <tr key={it.id}>
                    <td className="py-2.5 px-3 text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {it.productName}
                      {it.sku && (
                        <span className="text-slate-400 font-normal ml-1">
                          ({it.sku})
                        </span>
                      )}
                      {itemSettings.wholesalePrice && Boolean(it.isWholesaleApplied) && (
                        <span className="ml-1.5 inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          Wholesale
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {it.batch ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-purple-50 text-primary-text font-mono text-[11px] font-bold border border-purple-200/80">
                          {it.batch}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal">
                          —
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                      {it.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      ₹{it.unitPrice.toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {formatDocumentDiscountCell(
                        {
                          discountPercent: it.discountPercent,
                          discountAmount: (it as any).apiDiscountAmount,
                        },
                        "₹",
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {formatDocumentTaxCell(
                        {
                          taxPercent:
                            sale.withGst !== false ? it.taxPercent : 0,
                          taxAmount:
                            sale.withGst !== false
                              ? (it as any).apiTaxAmount
                              : 0,
                        },
                        sale.withGst !== false,
                        "₹",
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      ₹
                      {it.total.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom Breakdown */}
        <div className="flex justify-end text-xs">
          <div className="w-80 space-y-1.5 p-4 bg-slate-50 rounded-2xl border border-slate-200">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal:</span>
              <span className="font-semibold text-slate-900">
                ₹
                {sale.subtotal.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
            {sale.totalDiscount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount:</span>
                <span>
                  -₹
                  {sale.totalDiscount.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            )}
            {sale.taxableAmount !== undefined && (
              <div className="flex justify-between text-slate-700 font-semibold border-t border-slate-200 pt-1.5">
                <span>Amount (After Discount):</span>
                <span>
                  ₹
                  {sale.taxableAmount.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            )}
            {sale.withGst !== false && sale.totalTax > 0 ? (
              sale.gstType === "inter_state" ? (
                <div className="flex justify-between text-slate-600">
                  <span>IGST (Inter-State Tax):</span>
                  <span className="font-medium text-slate-800">
                    +₹
                    {(sale.igst !== undefined
                      ? sale.igst
                      : sale.totalTax
                    ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>CGST (Central Tax - 50%):</span>
                    <span className="font-medium text-slate-800">
                      +₹
                      {(sale.cgst !== undefined
                        ? sale.cgst
                        : sale.totalTax / 2
                      ).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>SGST (State Tax - 50%):</span>
                    <span className="font-medium text-slate-800">
                      +₹
                      {(sale.sgst !== undefined
                        ? sale.sgst
                        : sale.totalTax / 2
                      ).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                </>
              )
            ) : (
              <div className="flex justify-between text-amber-700 font-medium">
                <span>Tax (Without GST):</span>
                <span>₹0.00 (Exempt)</span>
              </div>
            )}
            {sale.shippingCharges > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Shipping:</span>
                <span>
                  +₹
                  {sale.shippingCharges.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            )}
            {Number(sale.otherCharges) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Other Charges:</span>
                <span>
                  +₹
                  {Number(sale.otherCharges).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            )}
            {Number(sale.roundOff) !== 0 && sale.roundOff !== undefined && (
              <div className="flex justify-between text-slate-600">
                <span>Round Off:</span>
                <span>
                  {Number(sale.roundOff) > 0 ? "+" : "-"}₹
                  {Math.abs(Number(sale.roundOff)).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            )}
            <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-sm text-primary-text">
              <span>Grand Total:</span>
              <span>
                ₹
                {sale.grandTotal.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
            {Number(sale.totalReturned) > 0 && (
              <>
                <div className="flex justify-between text-rose-600 font-semibold">
                  <span>Sales Return:</span>
                  <span>
                    -₹
                    {Number(sale.totalReturned).toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-slate-800">
                  <span>Net Invoice Amount:</span>
                  <span>
                    ₹
                    {Math.max(
                      0,
                      sale.grandTotal - Number(sale.totalReturned),
                    ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </>
            )}
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>Amount Paid:</span>
              <span>
                ₹
                {sale.paidAmount.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
            <div className="flex justify-between text-amber-600 font-bold border-t border-slate-200 pt-1.5">
              <span>Balance Due:</span>
              <span>
                ₹
                {sale.balance.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Payment History & Transactions Section */}
        <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 shadow-2xs">
                <History className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div>
                <h4 className="text-xs sm:text-[13px] font-bold text-slate-900">
                  Payment History &amp; Settlements
                </h4>
                <p className="text-[11px] text-slate-500">
                  Breakdown of recorded payments and transaction references
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  sale.paymentStatus === "Paid"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : sale.paymentStatus === "Partial"
                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                      : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {sale.paymentStatus === "Paid" ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Clock className="w-3.5 h-3.5" />
                )}
                <span>{sale.paymentStatus}</span>
              </span>
            </div>
          </div>

          {sale.paymentSplits &&
          sale.paymentSplits.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200/80 text-slate-600 font-semibold">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Payment Method</th>
                    <th className="py-2.5 px-3">Reference / Txn ID</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Amount Paid</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {sale.paymentSplits.map((split, sIdx) => (
                    <tr
                      key={split.id || sIdx}
                      className="hover:bg-slate-50/50"
                    >
                      <td className="py-2.5 px-3 text-slate-400 font-medium">
                        {sIdx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-100 font-bold text-[11px]">
                          {split.method}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        {split.referenceNo || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 font-medium">
                        {formatDate(sale.saleDate)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-600">
                        ₹
                        {Number(split.amount || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Settled</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-3.5 bg-white rounded-xl border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-600">
                  Primary Method:
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-100 font-bold text-[11px]">
                  {sale.paymentMethod || "Cash"}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-slate-500">
                  Date:{" "}
                  <strong className="text-slate-700 font-semibold">
                    {formatDate(sale.saleDate)}
                  </strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Amount Paid:</span>
                  <span className="font-bold text-emerald-600 text-sm">
                    ₹
                    {sale.paidAmount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Close footer */}
        <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end items-stretch sm:items-center gap-2.5 sm:gap-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onClose()}
            className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-2"
          >
            <X className="w-4 h-4 text-slate-500" />
            <span>Close</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
