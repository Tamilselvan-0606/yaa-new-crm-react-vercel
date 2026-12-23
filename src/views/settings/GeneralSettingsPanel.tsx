import React, { useEffect, useState } from "react";
import { Loader2, Save, Sliders } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { FirmItem } from "../../api/commerce/firmApi";
import {
  generalSettingsApi,
  GeneralSettingsResponse,
} from "../../api/platform/generalSettingsApi";
import { baseApi } from "../../api/baseApi";
import { useAppDispatch } from "../../hooks/redux";
import { SettingsInfoPopover } from "../../components/common/SettingsInfoPopover";
import { SETTINGS_INFO } from "./settingsInfoData";
import { getApiErrorMessage } from "../../utils/formValidation";

interface GeneralSettingsPanelProps {
  firms: FirmItem[];
  firmsLoading: boolean;
  generalSettingsRes?: GeneralSettingsResponse;
}

export const GeneralSettingsPanel: React.FC<GeneralSettingsPanelProps> = ({
  firms,
  firmsLoading,
  generalSettingsRes,
}) => {
  const { isAdmin, showToast } = useAuth();
  const dispatch = useAppDispatch();

  const [genGstinNumber, setGenGstinNumber] = useState(true);
  const [genStopNegativeStock, setGenStopNegativeStock] = useState(false);
  const [poDetailsOnTransactions, setPoDetailsOnTransactions] = useState(false);
  const [ewayBillNo, setEwayBillNo] = useState(false);

  const [genMoreEstimate, setGenMoreEstimate] = useState(true);
  const [genMoreProforma, setGenMoreProforma] = useState(true);
  const [genMoreSaleOrder, setGenMoreSaleOrder] = useState(true);
  const [genMoreDeliveryChallan, setGenMoreDeliveryChallan] = useState(true);
  const [genMoreExpenses, setGenMoreExpenses] = useState(true);
  const [genMoreSalesRep, setGenMoreSalesRep] = useState(true);
  const [genMoreCollection, setGenMoreCollection] = useState(true);

  const [genMultiFirmEnabled, setGenMultiFirmEnabled] = useState(false);
  const [genSelectedFirmId, setGenSelectedFirmId] = useState("");
  const [isSavingGeneral, setIsSavingGeneral] = useState(false);

  useEffect(() => {
    if (!firms.length) return;
    setGenSelectedFirmId((prev) =>
      prev && firms.some((f) => f.id === prev) ? prev : firms[0]?.id || "",
    );
  }, [firms]);

  useEffect(() => {
    const data = generalSettingsRes?.data as any;
    if (!data) return;

    const appCfg = data.application;
    if (appCfg) {
      if (typeof appCfg.gstinNumber === "boolean") setGenGstinNumber(appCfg.gstinNumber);
      if (typeof appCfg.stopSaleOnNegativeStock === "boolean") {
        setGenStopNegativeStock(appCfg.stopSaleOnNegativeStock);
      }
      if (typeof appCfg.customersPoDetailsOnTransactions === "boolean") {
        setPoDetailsOnTransactions(appCfg.customersPoDetailsOnTransactions);
      }
      if (typeof appCfg.eWayBillNo === "boolean") setEwayBillNo(appCfg.eWayBillNo);
    }

    const moreCfg = data.moreTransactions;
    if (moreCfg) {
      if (typeof moreCfg.estimateQuotation === "boolean") setGenMoreEstimate(moreCfg.estimateQuotation);
      if (typeof moreCfg.proformaInvoice === "boolean") setGenMoreProforma(moreCfg.proformaInvoice);
      if (typeof moreCfg.salePurchaseOrder === "boolean") setGenMoreSaleOrder(moreCfg.salePurchaseOrder);
      if (typeof moreCfg.deliveryChallan === "boolean") setGenMoreDeliveryChallan(moreCfg.deliveryChallan);
      if (typeof moreCfg.expenses === "boolean") setGenMoreExpenses(moreCfg.expenses);
      if (typeof moreCfg.salesRepresentative === "boolean") setGenMoreSalesRep(moreCfg.salesRepresentative);
      if (typeof moreCfg.collections === "boolean") setGenMoreCollection(moreCfg.collections);
    }

    const multiFirmCfg = data.multiFirm;
    if (multiFirmCfg) {
      if (typeof multiFirmCfg.multiFirmEnabled === "boolean") {
        setGenMultiFirmEnabled(multiFirmCfg.multiFirmEnabled);
      }
      if (typeof multiFirmCfg.defaultFirmId === "string") {
        setGenSelectedFirmId(multiFirmCfg.defaultFirmId);
      } else if (multiFirmCfg.defaultFirmId === null) {
        setGenSelectedFirmId("");
      }
    }
  }, [generalSettingsRes]);

  const handleSaveGeneralSettings = async () => {
    if (!isAdmin) {
      showToast(
        "error",
        "Unauthorized",
        "Only Administrators can update General Settings.",
      );
      return;
    }
    const localSnapshot = {
      application: {
        gstinNumber: genGstinNumber,
        stopSaleOnNegativeStock: genStopNegativeStock,
        customersPoDetailsOnTransactions: poDetailsOnTransactions,
        eWayBillNo: ewayBillNo,
      },
      moreTransactions: {
        estimateQuotation: genMoreEstimate,
        proformaInvoice: genMoreProforma,
        salePurchaseOrder: genMoreSaleOrder,
        deliveryChallan: genMoreDeliveryChallan,
        expenses: genMoreExpenses,
        salesRepresentative: genMoreSalesRep,
        collections: genMoreCollection,
      },
      multiFirm: {
        multiFirmEnabled: genMultiFirmEnabled,
        defaultFirmId: genSelectedFirmId || null,
      },
    };
    try {
      localStorage.setItem(
        "yaa_crm_general_settings_v1",
        JSON.stringify(localSnapshot),
      );
      window.dispatchEvent(
        new CustomEvent("yaa_general_settings_updated", { detail: localSnapshot }),
      );
    } catch {
      // ignore storage errors
    }

    setIsSavingGeneral(true);
    try {
      const res = await generalSettingsApi.updateGeneralSettings(
        localSnapshot as any,
      );
      dispatch(baseApi.util.invalidateTags(["GeneralSetting"]));
      showToast(
        "success",
        "General Settings Saved",
        res?.message || "General settings updated successfully.",
      );
    } catch (err: any) {
      if (err?.status === 404) {
        showToast(
          "success",
          "General Settings Saved",
          "General settings saved locally.",
        );
      } else {
        showToast(
          "error",
          "Save Failed",
          getApiErrorMessage(err, "Failed to save general settings."),
        );
      }
    } finally {
      setIsSavingGeneral(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header matching Taxes & GST */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-primary-text" />
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              General Settings
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure application preferences, multi-firm, and transactions.
          </p>
        </div>
        <button
          type="button"
          disabled={isSavingGeneral}
          onClick={() => void handleSaveGeneralSettings()}
          className="h-9 sm:h-10 px-4 sm:px-5 bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto disabled:opacity-50"
        >
          {isSavingGeneral ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{isSavingGeneral ? "Saving..." : "Save Changes"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Application Card */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 pb-3 border-b border-slate-100">
            Application
          </h4>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={genGstinNumber}
              onChange={(e) => setGenGstinNumber(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>GSTIN Number</span>
            <SettingsInfoPopover info={SETTINGS_INFO.gstinNumber} />
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={genStopNegativeStock}
              onChange={(e) => setGenStopNegativeStock(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>Stop Sale on Negative Stock</span>
            <SettingsInfoPopover info={SETTINGS_INFO.stopSaleOnNegativeStock} />
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={poDetailsOnTransactions}
              onChange={(e) => setPoDetailsOnTransactions(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>Customers P.O. Details on Transactions</span>
            <SettingsInfoPopover
              info={SETTINGS_INFO.customersPoDetailsOnTransactions}
            />
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={ewayBillNo}
              onChange={(e) => setEwayBillNo(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>E way bill no</span>
            <SettingsInfoPopover info={SETTINGS_INFO.eWayBillNo} />
          </label>
        </div>

        {/* More Transactions Card */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 pb-3 border-b border-slate-100">
            More Transactions
          </h4>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={genMoreEstimate}
              onChange={(e) => setGenMoreEstimate(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>Estimate/Quotation</span>
            <SettingsInfoPopover info={SETTINGS_INFO.estimateQuotation} />
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={genMoreProforma}
              onChange={(e) => setGenMoreProforma(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>Proforma Invoice</span>
            <SettingsInfoPopover info={SETTINGS_INFO.proformaInvoice} />
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={genMoreSaleOrder}
              onChange={(e) => setGenMoreSaleOrder(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>Sale/Purchase Order</span>
            <SettingsInfoPopover info={SETTINGS_INFO.salePurchaseOrder} />
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={genMoreDeliveryChallan}
              onChange={(e) => setGenMoreDeliveryChallan(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>Delivery Challan</span>
            <SettingsInfoPopover info={SETTINGS_INFO.deliveryChallan} />
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={genMoreExpenses}
              onChange={(e) => setGenMoreExpenses(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>Expenses</span>
            <SettingsInfoPopover info={SETTINGS_INFO.expenses} />
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={genMoreSalesRep}
              onChange={(e) => setGenMoreSalesRep(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>Sales Representative</span>
            <SettingsInfoPopover info={SETTINGS_INFO.salesRepresentative} />
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={genMoreCollection}
              onChange={(e) => setGenMoreCollection(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
            />
            <span>Collections</span>
            <SettingsInfoPopover info={SETTINGS_INFO.collections} />
          </label>
        </div>

        {/* COLUMN 2: Multi Firm */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <label className="flex items-center gap-2.5 cursor-pointer text-xs font-extrabold uppercase tracking-wider text-slate-900">
              <input
                type="checkbox"
                checked={genMultiFirmEnabled}
                onChange={(e) => setGenMultiFirmEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary/20 cursor-pointer"
              />
              <span>Multi Firm</span>
            </label>
          </div>

          <div className="space-y-2">
            {firmsLoading ? (
              <div className="py-3 text-xs text-slate-400">
                Loading firms...
              </div>
            ) : firms.length === 0 ? (
              <div className="py-3 text-xs text-slate-400">
                No firms configured yet.
              </div>
            ) : (
              firms.map((firm, idx) => {
                const isSelected = genSelectedFirmId === firm.id;
                return (
                  <div
                    key={firm.id}
                    onClick={() => setGenSelectedFirmId(firm.id)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-[4px] border cursor-pointer transition-all ${
                      isSelected
                        ? "border-primary bg-purple-50/30"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="genSelectedFirm"
                        checked={isSelected}
                        onChange={() => setGenSelectedFirmId(firm.id)}
                        className="w-4 h-4 text-primary-text border-slate-300 focus:ring-primary/20 cursor-pointer"
                      />
                      <span className="text-xs sm:text-[13px] font-medium text-slate-700">
                        {firm.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {idx === 0 && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          DEFAULT
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
