import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info, Loader2, Search } from 'lucide-react';
import {
  buildBankAccountPayload,
  organizationBankApi,
  type BankAccountFormValues,
  type OrganizationBankItem,
} from '../../api/platform/organizationBankApi';
import { notifyOrganizationBanksUpdated } from '../../hooks/useOrganizationBanks';
import { toast } from '../../utils/toast';
import { getApiErrorMessage } from '../../utils/formValidation';
import { Button } from './Button';
import { DateInput } from './DateInput';
import { Modal } from './Modal';

interface AddBankAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (displayName: string, createdBank: OrganizationBankItem) => void;
  hasExistingBanks?: boolean;
}

const createInitialForm = (): BankAccountFormValues => ({
  accountDisplayName: '',
  openingBalance: '',
  asOfDate: '',
  accountNumber: '',
  ifscCode: '',
  bankName: '',
  accountHolderName: '',
  branchName: '',
  accountType: '',
  printBankDetailsOnInvoices: false,
  isDefault: false,
});

export const AddBankAccountModal: React.FC<AddBankAccountModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const [form, setForm] = useState<BankAccountFormValues>(() =>
    createInitialForm(),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isLookingUpIfsc, setIsLookingUpIfsc] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(createInitialForm());
    }
  }, [isOpen]);

  const handleIfscLookup = async () => {
    const code = form.ifscCode.trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      toast.error('Enter a valid 11-character IFSC code (e.g. SBIN0001234).');
      return;
    }
    setIsLookingUpIfsc(true);
    try {
      const res = await fetch(`https://ifsc.razorpay.com/${code}`);
      if (!res.ok) {
        toast.error('IFSC code not found. Please enter Bank Name manually.');
        return;
      }
      const data = await res.json();
      setForm((prev) => ({
        ...prev,
        ifscCode: code,
        bankName: data.BANK || prev.bankName,
        branchName: data.BRANCH || prev.branchName,
        accountDisplayName: prev.accountDisplayName || data.BANK || '',
      }));
      toast.success(
        `Fetched ${data.BANK || code}${data.BRANCH ? ` (${data.BRANCH})` : ''}.`,
      );
    } catch {
      toast.error(
        'Unable to verify IFSC online. You can enter Bank Name manually.',
      );
    } finally {
      setIsLookingUpIfsc(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const displayName = form.accountDisplayName.trim();

    if (!displayName) {
      toast.error('Account Display Name is required.');
      return;
    }

    if (form.printBankDetailsOnInvoices) {
      if (!form.accountNumber.trim()) {
        toast.error('Account Number is required.');
        return;
      }
      if (!form.bankName.trim()) {
        toast.error('Bank Name is required.');
        return;
      }
    }

    if (form.openingBalance.trim() !== '' && !Number.isFinite(Number(form.openingBalance))) {
      toast.error('Please enter a valid Opening Balance.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = buildBankAccountPayload(form);

      const res = await organizationBankApi.create(payload);
      const created = res?.data;

      notifyOrganizationBanksUpdated(created);
      toast.success(`Bank account "${displayName}" added.`);
      if (created) {
        onCreated?.(displayName, created);
      }
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save bank account'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Bank Account"
      subtitle="Add a bank account to use immediately in your payment dropdown"
      headerGradient
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="font-semibold text-slate-600 block mb-1">
              Account Display Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={form.accountDisplayName}
              onChange={(e) =>
                setForm({ ...form, accountDisplayName: e.target.value })
              }
              placeholder="e.g. SBI Current, HDFC"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#33077C]"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1">
              Opening Balance
            </label>
            <input
              type="number"
              step="0.01"
              value={form.openingBalance}
              onChange={(e) =>
                setForm({ ...form, openingBalance: e.target.value })
              }
              placeholder="Enter Opening Balance"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 tabular-nums focus:outline-none focus:border-[#33077C]"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1">
              As of Date
            </label>
            <DateInput
              value={form.asOfDate}
              onChange={(val) => setForm({ ...form, asOfDate: val })}
              heightClass="h-10"
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <label className="flex items-center gap-2.5 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.printBankDetailsOnInvoices}
              onChange={(e) =>
                setForm({
                  ...form,
                  printBankDetailsOnInvoices: e.target.checked,
                })
              }
              className="w-4 h-4 accent-[#33077C] rounded"
            />
            <span>Print Bank Details on Invoices</span>
            <span
              title="Enable to enter Account Number, IFSC, Bank Name, and Account Holder Name and include them on invoices."
              className="text-slate-400 hover:text-slate-600"
            >
              <Info className="w-3.5 h-3.5" />
            </span>
          </label>
        </div>

        {form.printBankDetailsOnInvoices && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Account Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.accountNumber}
                onChange={(e) =>
                  setForm({ ...form, accountNumber: e.target.value })
                }
                placeholder="Enter Account Number"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 tabular-nums focus:outline-none focus:border-[#33077C]"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                IFSC Code
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={form.ifscCode}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      ifscCode: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="Enter IFSC"
                  className="w-full h-10 pl-3 pr-9 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-[#33077C]"
                />
                <button
                  type="button"
                  onClick={handleIfscLookup}
                  disabled={isLookingUpIfsc}
                  title="Lookup Bank & Branch by IFSC Code"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#33077C] hover:bg-purple-50 cursor-pointer disabled:opacity-50"
                >
                  {isLookingUpIfsc ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Bank Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                placeholder="Enter Bank Name"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#33077C]"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Account Holder Name
              </label>
              <input
                type="text"
                value={form.accountHolderName}
                onChange={(e) =>
                  setForm({ ...form, accountHolderName: e.target.value })
                }
                placeholder="Enter Account Holder Name"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#33077C]"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Branch Name
              </label>
              <input
                type="text"
                value={form.branchName}
                onChange={(e) =>
                  setForm({ ...form, branchName: e.target.value })
                }
                placeholder="Branch"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#33077C]"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Account Type
              </label>
              <select
                value={form.accountType}
                onChange={(e) =>
                  setForm({ ...form, accountType: e.target.value })
                }
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#33077C]"
              >
                <option value="">Select Account Type</option>
                <option value="Current">Current</option>
                <option value="Savings">Savings</option>
                <option value="Overdraft">Overdraft (OD)</option>
              </select>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-100">
          <label className="flex items-center gap-2.5 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) =>
                setForm({ ...form, isDefault: e.target.checked })
              }
              className="w-4 h-4 accent-[#33077C] rounded"
            />
            <span>Set as Default Settlement Bank Account</span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={isSaving}
            icon={<CheckCircle2 className="w-4 h-4" />}
          >
            Save Bank Account
          </Button>
        </div>
      </form>
    </Modal>
  );
};
