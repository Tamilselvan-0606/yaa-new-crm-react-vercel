import React, { useState } from "react";
import { MessageSquare, Save } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export const WhatsAppIntegrationPanel: React.FC = () => {
  const { showToast } = useAuth();

  const [whatsappEnabled] = useState(true);
  const [whatsappProvider, setWhatsappProvider] = useState("meta_cloud");
  const [whatsappPhoneNumberId, setWhatsappPhoneNumberId] =
    useState("104829104829104");
  const [whatsappBusinessAccountId, setWhatsappBusinessAccountId] =
    useState("209384029384029");
  const [whatsappAccessToken, setWhatsappAccessToken] = useState(
    "••••••••••••••••••••••••••••••",
  );
  const [whatsappAutoSendInvoice, setWhatsappAutoSendInvoice] = useState(true);
  const [whatsappAutoSendReceipt, setWhatsappAutoSendReceipt] = useState(true);
  const [whatsappAutoSendReminder, setWhatsappAutoSendReminder] =
    useState(true);

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
              WhatsApp Cloud &amp; Business API Integration
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure automated messaging for invoices, payment receipts, and
              balance reminders.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shadow-2xs ${
              whatsappEnabled
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80 ring-1 ring-emerald-500/10"
                : "bg-slate-100 text-slate-600 border border-slate-200"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${whatsappEnabled ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`}
            />
            {whatsappEnabled ? "Service Active" : "Service Inactive"}
          </span>
          <button
            type="button"
            onClick={() =>
              showToast(
                "success",
                "WhatsApp Settings Saved",
                "WhatsApp configuration updated for this session.",
              )
            }
            className="h-9 sm:h-10 px-4 sm:px-5 bg-[#33077C] hover:bg-[#432eb5] text-white text-xs sm:text-[13px] font-bold rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>Save Changes</span>
          </button>
        </div>
      </div>

      {/* API Credentials Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-6">
        <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
          <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 uppercase tracking-wider">
            API Credentials &amp; Gateway Settings
          </h4>
          <span className="text-[11px] font-semibold text-slate-400">
            Meta Graph API v20.0
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-600 block mb-1.5">
              API Provider
            </label>
            <select
              value={whatsappProvider}
              onChange={(e) => setWhatsappProvider(e.target.value)}
              className="w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all cursor-pointer"
            >
              <option value="meta_cloud">Meta Cloud API (Official)</option>
              <option value="wati">Wati.io</option>
              <option value="interakt">Interakt.shop</option>
              <option value="aisensy">AiSensy</option>
            </select>
          </div>

          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-600 block mb-1.5">
              Phone Number ID
            </label>
            <input
              type="text"
              value={whatsappPhoneNumberId}
              onChange={(e) => setWhatsappPhoneNumberId(e.target.value)}
              placeholder="e.g. 104829104829104"
              className="w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all font-mono"
            />
          </div>

          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-600 block mb-1.5">
              WhatsApp Business Account ID (WABA)
            </label>
            <input
              type="text"
              value={whatsappBusinessAccountId}
              onChange={(e) => setWhatsappBusinessAccountId(e.target.value)}
              placeholder="e.g. 209384029384029"
              className="w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all font-mono"
            />
          </div>

          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-600 block mb-1.5">
              Permanent Access Token
            </label>
            <input
              type="password"
              value={whatsappAccessToken}
              onChange={(e) => setWhatsappAccessToken(e.target.value)}
              placeholder="••••••••••••••••••••••••••••••••••••••••"
              className="w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all font-mono"
            />
          </div>
        </div>
      </div>

      {/* Automated Notification Triggers Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
          <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 uppercase tracking-wider">
            Automated Notification Triggers
          </h4>
          <span className="text-[11px] text-slate-400 font-medium">
            Instant customer notifications
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {[
            {
              id: "invoice",
              title: "Auto-send PDF when Invoice is finalized",
              desc: "Dispatches customer tax invoice PDF link on invoice confirmation",
              checked: whatsappAutoSendInvoice,
              onChange: setWhatsappAutoSendInvoice,
            },
            {
              id: "receipt",
              title: "Auto-send confirmation on Payment Receipt",
              desc: "Sends digital receipt acknowledgment as soon as payment is recorded",
              checked: whatsappAutoSendReceipt,
              onChange: setWhatsappAutoSendReceipt,
            },
            {
              id: "reminder",
              title: "Send reminder alerts before payment due date",
              desc: "Automated friendly payment schedule alerts 3 days before due date",
              checked: whatsappAutoSendReminder,
              onChange: setWhatsappAutoSendReminder,
            },
          ].map((trigger) => (
            <label
              key={trigger.id}
              className="flex items-center justify-between py-3.5 px-2 hover:bg-slate-50/70 rounded-lg cursor-pointer transition-colors group"
            >
              <div className="space-y-0.5 pr-4">
                <span className="text-xs sm:text-[13px] font-semibold text-slate-800 block group-hover:text-[#33077C] transition-colors">
                  {trigger.title}
                </span>
                <span className="text-[11px] text-slate-400 block font-normal">
                  {trigger.desc}
                </span>
              </div>
              <input
                type="checkbox"
                checked={trigger.checked}
                onChange={(e) => trigger.onChange(e.target.checked)}
                className="w-4.5 h-4.5 rounded border-slate-300 text-[#33077C] focus:ring-[#33077C] accent-[#33077C] cursor-pointer shrink-0"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};
