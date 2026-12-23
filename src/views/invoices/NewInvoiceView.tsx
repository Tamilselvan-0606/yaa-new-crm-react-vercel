import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ManualDocNumberInput } from '../../components/common/ManualDocNumberInput';
import {
  Building2,
  UsersRound,
  Plus,
  Search,
  FileText,
  Receipt,
  Calendar,
  ChevronDown,
  Check,
  X,
  Tag,
  RefreshCw,
  Trash2,
  CheckCircle2,
  FileSpreadsheet,
  Clock,
  Sparkles,
  Info,
  Mail,
  MapPin,
  Pencil,
  CreditCard,
  Landmark,
  FolderPlus,
  Boxes,
  ArrowLeft,
  Loader2,
  Eye,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { Customer } from '../../types';
import { CustomerFormModal } from '../../components/forms/CustomerFormModal';
import {
  sanitizeDocumentNumberInput,
  isValidDocumentNumber,
  DOCUMENT_NUMBER_ERROR_MESSAGE,
  sanitizeHsnCodeInput,
  sanitizeAlphaSpaceInput,
  sanitizeDigitsOnlyInput,
  sanitizeAlphanumericUpperInput,
  sanitizeUpiIdInput,
} from '../../utils/validation';
import { BankAccountSchema } from '../../validations';
import { FormError } from '../../components/common/FormError';
import { CustomSelect } from '../../components/common/CustomSelect';
import { useInvoiceStore, SavedInvoice } from '../../store/useInvoiceStore';
import { useProformaInvoiceStore } from '../../store/useProformaInvoiceStore';
import {
  proformaInvoiceApi,
  useGetPlatformProformaInvoicesQuery,
  CreateProformaRequest,
  UpdateProformaRequest,
  invoiceApi,
  useGetPlatformInvoicesQuery,
  CreateInvoiceRequest,
  UpdateInvoiceRequest,
  InvoiceApiItem,
  organizationApi,
  subOrganizationApi,
  OrganizationApiItem,
  subscriptionPlanApi,
  platformClientApi,
  PlatformClientItem,
  getStoredOrganizationId,
  quoteApi,
} from '../../api';
import {
  useGetDefaultSuperAdminDetailQuery,
  useGetSuperAdminDetailByIdQuery,
  useUpdateSuperAdminDetailMutation,
  getDocSuperAdminDetailId,
  getApiErrorMessage,
  type SuperAdminDetail,
  type UpdateSuperAdminDetailRequest,
} from '../../api/platform/superAdminDetailsApi';

import { organizationBankApi, type OrganizationBankItem } from '../../api/platform/organizationBankApi';
import { formatPhoneNumber } from '../../utils/fieldValidators';

interface BankAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  accountType?: string;
  upiId?: string;
  isDefault?: boolean;
}

interface SaleItem {
  id: string;
  name: string;
  description: string;
  hsnCode: string;
  qty: number;
  taxPercent: number; // GST
  unitPrice: number; // Price
  discountPercent?: number; // Discount %
  discount: number; // Discount Amount (₹)
  discountType?: 'percent' | 'amount';
}

// The API stores only the document's total discount (no per-line % / ₹), so remember here how each line's
// discount was entered. Used when the document is opened for edit, so a % discount stays in the % column.
type DiscountPref = { type: 'percent' | 'amount'; percent: number };
const discountPrefsKey = (kind: string, docId: string) => `yaa_discount_prefs_${kind}_${docId}`;

const saveDiscountPrefs = (
  kind: string,
  docId: string | undefined,
  lines: Array<{ discountType?: 'percent' | 'amount'; discountPercent?: number }>,
) => {
  if (!docId) return;
  try {
    const prefs: DiscountPref[] = lines.map((l) => ({
      type: l.discountType === 'percent' ? 'percent' : 'amount',
      percent: Number(l.discountPercent) || 0,
    }));
    localStorage.setItem(discountPrefsKey(kind, docId), JSON.stringify(prefs));
  } catch {
    // storage unavailable: edit falls back to showing the discount as an amount
  }
};

const loadDiscountPrefs = (kind: string, docId: string | undefined, lineCount: number): DiscountPref[] | null => {
  if (!docId) return null;
  try {
    const raw = localStorage.getItem(discountPrefsKey(kind, docId));
    const prefs = raw ? JSON.parse(raw) : null;
    return Array.isArray(prefs) && prefs.length === lineCount ? prefs : null;
  } catch {
    return null;
  }
};

interface NewInvoiceViewProps {
  isProforma?: boolean;
}

export const NewInvoiceView: React.FC<NewInvoiceViewProps> = ({ isProforma = false }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const invoiceToEdit = (location.state as any)?.invoiceToEdit as SavedInvoice | undefined;
  // Duplicate / Convert: prefill like an edit, but save as a new record with a fresh number and date
  const invoiceToDuplicate = (location.state as any)?.invoiceToDuplicate as SavedInvoice | undefined;
  const convertedFromQuoteNumber = (location.state as any)?.convertedFromQuoteNumber as string | undefined;
  const convertedFromQuoteId = (location.state as any)?.convertedFromQuoteId as string | undefined;
  const convertedFromProformaNumber = (location.state as any)?.convertedFromProformaNumber as string | undefined;
  const convertedFromProformaId = (location.state as any)?.convertedFromProformaId as string | undefined;
  const { showToast, isSuperAdmin, isOrgSuperAdmin, currentUser } = useAuth();
  const { addInvoice: addStandardInvoice } = useInvoiceStore();
  const { addProformaInvoice } = useProformaInvoiceStore();
  const addInvoice = isProforma ? addProformaInvoice : addStandardInvoice;

  const [commerceCustomers] = useState<Customer[]>([]);

  // Top Action: Active Mode ('new' | 'existing')
  const [saleMode, setSaleMode] = useState<'new' | 'existing'>('new');
  const [isExistingInvoiceModalOpen, setIsExistingInvoiceModalOpen] = useState(false);

  // Column 1: Company Details & Selected Product Suite
  const [companyLogo, setCompanyLogo] = useState<string>('');
  const [companyDetails, setCompanyDetails] = useState({
    name: '',
    taxId: '',
    pan: '',
    address: '',
    email: '',
    phone: '',
  });
  const [isEditingCompany, setIsEditingCompany] = useState(false);

  // Platform administrator: seller ("Sale Configuration") details come from the company-details API
  // (RTK Query, tag SuperAdminDetail). This screen only mounts for a new / edited invoice, so it is fetched then.
  const isPlatformAdmin = isSuperAdmin && !isOrgSuperAdmin;
  const [isSavingCompany, setIsSavingCompany] = useState(false);
  const companyLogoFileRef = useRef<HTMLInputElement>(null);
  const [updateSuperAdminDetail] = useUpdateSuperAdminDetailMutation();
  const defaultSellerQuery = useGetDefaultSuperAdminDetailQuery(undefined, { skip: !isPlatformAdmin });
  const defaultSeller: SuperAdminDetail | undefined = defaultSellerQuery.data?.data;
  const superAdminDetailId = defaultSeller?.id || null;

  const applySuperAdminDetail = (d: SuperAdminDetail) => {
    setCompanyDetails({
      name: d.companyName || '',
      taxId: d.gstNumber || '',
      pan: d.panNumber || '',
      address: d.address || '',
      email: d.email || '',
      phone: d.phoneNumber || '',
    });
    if (d.logoUrl) setCompanyLogo(d.logoUrl);
  };

  // Fill the card from the default company details (also when editing / duplicating, the saved row only carries
  // placeholder seller details for the platform administrator)
  useEffect(() => {
    if (defaultSeller) applySuperAdminDetail(defaultSeller);
  }, [defaultSeller]);

  const handleCompanyLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('error', 'Invalid File', 'Only image files (PNG, JPG, WEBP) are allowed for the logo.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('error', 'Logo Too Large', 'Logo must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) setCompanyLogo(ev.target.result as string);
    };
    reader.readAsDataURL(file);
  };

  const saveSuperAdminCompany = async (): Promise<boolean> => {
    if (!isPlatformAdmin || !superAdminDetailId) return true;
    setIsSavingCompany(true);
    try {
      const payload: UpdateSuperAdminDetailRequest = {
        companyName: companyDetails.name.trim(),
        gstNumber: (companyDetails.taxId || '').trim(),
        panNumber: ((companyDetails as any).pan || '').trim(),
        phoneNumber: (companyDetails.phone || '').trim(),
        email: (companyDetails.email || '').trim(),
        address: (companyDetails.address || '').trim(),
      };
      if (companyLogo.startsWith('data:')) payload.logoUrl = companyLogo;
      await updateSuperAdminDetail({ id: superAdminDetailId, payload }).unwrap();
      showToast('success', 'Company Details Updated', 'Sale configuration saved successfully.');
      return true;
    } catch (e) {
      showToast('error', 'Update Failed', getApiErrorMessage(e, 'Could not update company details.'));
      return false;
    } finally {
      setIsSavingCompany(false);
    }
  };

  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedProductSuite, setSelectedProductSuite] = useState<string>('Yaa connect');
  const [isCompanyProductDropdownOpen, setIsCompanyProductDropdownOpen] = useState(false);
  const [productSuiteSearchQuery, setProductSuiteSearchQuery] = useState('');
  const companyProductDropdownRef = useRef<HTMLDivElement>(null);
  // The serial number (PRO-... / INV-...) is generated by the backend when the document is saved; the form never sends one.
  // The box only previews the next number (highest existing number + 1) so the user can see it; the table shows what the backend returns.
  const existingInvoicesQuery = useGetPlatformInvoicesQuery(
    { page: 1, limit: 100, sortBy: 'createdAt', sortOrder: 'desc' },
    { skip: isProforma }
  );
  const existingProformasQuery = useGetPlatformProformaInvoicesQuery(
    { page: 1, limit: 100, sortBy: 'createdAt', sortOrder: 'desc' },
    { skip: !isProforma }
  );
  const isNumberSourceReady = isProforma ? existingProformasQuery.isSuccess : existingInvoicesQuery.isSuccess;
  // Used only when nothing exists yet: a random first serial, picked once
  const [firstSerialSeed] = useState(() => 1000 + Math.floor(Math.random() * 9000));

  const previewSerialNumber = useMemo(() => {
    const defaultPrefix = isProforma ? `PRO-${new Date().getFullYear()}-` : `INV-${new Date().getFullYear()}-`;
    const list = isProforma ? existingProformasQuery.data?.data : existingInvoicesQuery.data?.data;
    // Highest serial number in the response; the next one continues that same series (e.g. PRO-2026-0012 -> PRO-2026-0013)
    let best: { prefix: string; seq: number; len: number } | null = null;
    if (Array.isArray(list)) {
      list.forEach((item: any) => {
        const numStr = (isProforma ? item.proformaNumber : item.invoiceNumber) || '';
        // Reads PRO-2026-0012, PI-2026-0005, INV-YAA-0003 and similar: the trailing digits are the sequence
        const m = /^([A-Za-z]+-(?:[A-Za-z0-9]+-)?)(\d+)$/.exec(numStr);
        if (m && (!best || parseInt(m[2], 10) > best.seq)) best = { prefix: m[1], seq: parseInt(m[2], 10), len: m[2].length };
      });
    }
    if (!best) return `${defaultPrefix}${firstSerialSeed}`;
    const { prefix, seq, len } = best as { prefix: string; seq: number; len: number };
    return `${prefix}${String(seq + 1).padStart(Math.max(4, len), '0')}`;
  }, [isProforma, existingInvoicesQuery.data?.data, existingProformasQuery.data?.data, firstSerialSeed]);

  // Column 1: Invoice Number & Description
  const [invoiceNumber, setInvoiceNumber] = useState(invoiceToEdit?.invoiceNumber || '');
  const [manualNumber, setManualNumber] = useState(invoiceToEdit?.manualNumber || '');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const [createdDate, setCreatedDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });
  const [invoiceDescription, setInvoiceDescription] = useState('');

  // Column 1: Reference Number(s)
  const [referenceNumbers, setReferenceNumbers] = useState<string[]>([]);

  // Field Labels (Customizable)
  const [invoiceNumberLabel, setInvoiceNumberLabel] = useState(isProforma ? 'Proforma Invoice Number' : 'Invoice Number');
  const [invoiceDateLabel, setInvoiceDateLabel] = useState(isProforma ? 'Proforma Date' : 'Invoice Date');
  const [referenceLabel, setReferenceLabel] = useState('Reference Number');
  const [descriptionLabel, setDescriptionLabel] = useState(isProforma ? 'Proforma Description' : 'Invoice Description');

  const [showInvoiceNumber, setShowInvoiceNumber] = useState(true);
  const [showInvoiceDate, setShowInvoiceDate] = useState(true);
  const [showReferenceNumbers, setShowReferenceNumbers] = useState(true);
  const [showInvoiceDescription, setShowInvoiceDescription] = useState(true);

  // Dynamic Custom Invoice Fields
  const [customInvoiceFields, setCustomInvoiceFields] = useState<Array<{
    id: string;
    label: string;
    value: string;
    type: 'text' | 'date' | 'textarea';
  }>>([]);
  const [isAddFieldModalOpen, setIsAddFieldModalOpen] = useState(false);
  const [fieldManagerMode, setFieldManagerMode] = useState<'add' | 'edit'>('add');
  const [selectedFieldToEditId, setSelectedFieldToEditId] = useState<string>('');

  // New Field Form
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<'text' | 'date' | 'textarea'>('text');
  const [newFieldValue, setNewFieldValue] = useState('');

  // Edit Field Form
  const [editFieldLabel, setEditFieldLabel] = useState('');
  const [editFieldType, setEditFieldType] = useState<'text' | 'date' | 'textarea'>('text');
  const [editFieldValue, setEditFieldValue] = useState('');

  // Bank accounts come from the organization-banks API (scoped to the active organization / sub-organization)
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [bankAccountDetails, setBankAccountDetails] = useState('');
  const [isAddBankModalOpen, setIsAddBankModalOpen] = useState(false);
  const [isSavingBank, setIsSavingBank] = useState(false);
  const [viewingBank, setViewingBank] = useState<BankAccount | null>(null);
  const [newBank, setNewBank] = useState<Partial<BankAccount>>({
    bankName: '',
    accountName: '',
    accountNumber: '',
    ifscCode: '',
    accountType: '',
    branchName: '',
    upiId: '',
  });
  const [bankErrors, setBankErrors] = useState<Record<string, string>>({});

  const closeAddBankModal = () => {
    setIsAddBankModalOpen(false);
    setBankErrors({});
  };

  const updateNewBankField = (
    field: keyof BankAccount,
    rawValue: string,
    sanitizer: (val: string) => string,
  ) => {
    const clean = sanitizer(rawValue);
    setNewBank((prev) => ({ ...prev, [field]: clean }));
    setBankErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const selectedBank = bankAccounts.find((b) => b.id === selectedBankId) || (bankAccounts.length > 0 ? bankAccounts[0] : null);

  // Only banks that exist in the API (not one carried over from a duplicated document) can be sent as bankAccountId
  const selectedBankApiId = selectedBank && !selectedBank.id.startsWith('bank_') ? selectedBank.id : undefined;

  const mapApiBank = (b: OrganizationBankItem): BankAccount => ({
    id: b.id,
    bankName: b.bankName,
    accountName: b.accountHolderName || b.accountName || b.accountHolder || '',
    accountNumber: b.accountNumber,
    ifscCode: b.ifscCode || b.ifsc || '',
    branchName: b.branchName || '',
    accountType: b.accountType || '',
    upiId: b.upiId || '',
    isDefault: !!b.isDefault,
  });

  const getBankScope = () => {
    const orgId = currentUser?.organizationId || getStoredOrganizationId() || undefined;
    const subOrgId =
      localStorage.getItem('active_sub_organization_id_sales') ||
      localStorage.getItem('active_sub_organization_id') ||
      (currentUser as any)?.subOrganizationId ||
      undefined;
    const branchId =
      localStorage.getItem('active_branch_id_sales') || localStorage.getItem('active_branch_id') || undefined;
    return { orgId, subOrgId, branchId };
  };

  const bankAccountsRef = useRef<BankAccount[]>([]);
  bankAccountsRef.current = bankAccounts;
  const [banksReload, setBanksReload] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const { orgId, subOrgId, branchId } = getBankScope();
    organizationBankApi
      .list({ page: 1, limit: 100, status: 'Active', organizationId: orgId, subOrganizationId: subOrgId, branchId, sortBy: 'isDefault', sortOrder: 'desc' })
      .then((res) => {
        if (cancelled || !Array.isArray(res?.data)) return;
        const list = res.data.map(mapApiBank);
        setBankAccounts((prev) => {
          // keep a bank carried over from a duplicated document that is not in the API list
          const extras = prev.filter((p) => !list.some((l) => l.id === p.id || l.accountNumber === p.accountNumber));
          return [...list, ...extras];
        });
        setSelectedBankId((cur) => {
          if (cur && (list.some((l) => l.id === cur) || bankAccountsRef.current.some((b) => b.id === cur))) return cur;
          const pick = list.find((l) => l.isDefault) || list[0];
          if (pick) {
            setBankAccountDetails(pick.bankName);
            return pick.id;
          }
          return cur;
        });
      })
      .catch((err) => console.warn('Failed to load bank accounts:', err));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banksReload, currentUser?.organizationId]);

  const handleDeleteBank = async (bankId: string, bankName: string) => {
    try {
      if (!bankId.startsWith('bank_')) await organizationBankApi.remove(bankId);
    } catch (err: any) {
      showToast('error', 'Delete Failed', getApiErrorMessage(err, 'Could not delete the bank account.'));
      return;
    }
    const remaining = bankAccounts.filter((b) => b.id !== bankId);
    setBankAccounts(remaining);
    if (selectedBankId === bankId) {
      if (remaining.length > 0) {
        setSelectedBankId(remaining[0].id);
        setBankAccountDetails(remaining[0].bankName);
      } else {
        setSelectedBankId('');
        setBankAccountDetails('');
      }
    }
    showToast('info', 'Bank Account Deleted', `${bankName} was removed from the list.`);
  };

  const handleSaveNewBank = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = BankAccountSchema.safeParse({
      bankName: newBank.bankName ?? '',
      accountName: newBank.accountName ?? '',
      accountNumber: newBank.accountNumber ?? '',
      ifscCode: newBank.ifscCode ?? '',
      accountType: newBank.accountType ?? '',
      branchName: newBank.branchName ?? '',
      upiId: newBank.upiId ?? '',
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || '');
        if (key && !errs[key]) errs[key] = issue.message;
      }
      setBankErrors(errs);
      showToast('error', 'Invalid Bank Details', 'Please check the highlighted bank account fields.');
      return;
    }
    setBankErrors({});
    const valid = parsed.data;
    const { orgId, subOrgId, branchId } = getBankScope();
    try {
      setIsSavingBank(true);
      const res = await organizationBankApi.create({
        bankName: valid.bankName,
        accountHolderName: valid.accountName,
        accountNumber: valid.accountNumber,
        ifscCode: valid.ifscCode,
        accountType: valid.accountType || 'Current',
        branchName: valid.branchName || undefined,
        upiId: valid.upiId || undefined,
        isDefault: bankAccounts.length === 0,
        status: 'Active',
        organizationId: orgId,
        subOrganizationId: subOrgId || null,
        branchId: branchId || null,
      });
      const created = mapApiBank(res.data);
      setBankAccounts((prev) => [...prev, created]);
      setSelectedBankId(created.id);
      setBankAccountDetails(created.bankName);
      setIsAddBankModalOpen(false);
      setBankErrors({});
      setNewBank({ bankName: '', accountName: '', accountNumber: '', ifscCode: '', branchName: '', accountType: '', upiId: '' });
      showToast('success', 'Bank Account Added', `Added and selected ${created.bankName}.`);
    } catch (err: any) {
      showToast('error', 'Could Not Add Bank', getApiErrorMessage(err, 'Failed to save the bank account.'));
    } finally {
      setIsSavingBank(false);
    }
  };

  // Live platform organizations (for Platform Administrator)
  const [platformOrgs, setPlatformOrgs] = useState<OrganizationApiItem[]>([]);
  // Live platform clients (for Org Admin)
  const [platformClients, setPlatformClients] = useState<PlatformClientItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Bumped after a client is added so the client list is loaded again.
  const [clientsReload, setClientsReload] = useState(0);
  useEffect(() => {
    let isMounted = true;
    const fetchAllData = async () => {
      const orgId = currentUser?.organizationId || getStoredOrganizationId();

      if (isSuperAdmin && !isOrgSuperAdmin) {
        // Platform Administrator: load registered organizations
        try {
          const res = await organizationApi.getOrganizations(1, 100);
          if (isMounted && res.data) {
            setPlatformOrgs(res.data);
          }
        } catch (err) {
          console.error('Failed to load organizations in NewInvoiceView:', err);
        }
      } else {
        // 1. Resolve Seller / Company Info: Check if logged in / active as Sub-Organization first, else Parent Organization
        let sellerResolved = false;
        const userRole = (currentUser?.role || '').toString().toUpperCase();
        const isSubOrgUser =
          userRole === 'SUB_ORG_ADMIN' ||
          userRole === 'SUBORGADMIN' ||
          currentUser?.email?.toLowerCase().includes('suborg') ||
          (currentUser as any)?.subOrganizationId ||
          (currentUser as any)?.subOrganization?.id ||
          (currentUser as any)?.memberships?.some((m: any) => m.subOrganizationId);

        const activeSubOrgId =
          localStorage.getItem('active_sub_organization_id_sales') ||
          localStorage.getItem('active_sub_organization_id') ||
          (currentUser as any)?.subOrganizationId ||
          (currentUser as any)?.subOrganization?.id ||
          (currentUser as any)?.memberships?.[0]?.subOrganizationId;

        const activeSubOrgName =
          localStorage.getItem('active_sub_organization_sales') ||
          localStorage.getItem('active_sub_organization') ||
          (currentUser as any)?.subOrganization?.name ||
          (currentUser as any)?.subOrganizationName ||
          '';

        // Pre-fetch active parent organization details so we can fall back if sub-org lacks specific fields
        let parentOrg: any = null;
        if (orgId) {
          try {
            const orgRes = await organizationApi.getOrganizationById(orgId);
            if (isMounted && orgRes?.data) {
              parentOrg = orgRes.data;
            }
          } catch (e) {
            console.warn('Notice: Could not load parent organization details for NewInvoiceView:', e);
          }
        }

        if (orgId && (isSubOrgUser || (activeSubOrgName && activeSubOrgName !== 'All') || activeSubOrgId)) {
          try {
            const subRes = await subOrganizationApi.getSubOrganizations(
              { page_no: 1, page_size: 100, pagination_required: 'false' },
              orgId
            );
            if (isMounted && subRes?.data && Array.isArray(subRes.data) && subRes.data.length > 0) {
              const matchedSub =
                (activeSubOrgId ? subRes.data.find((s) => s.id === activeSubOrgId) : null) ||
                (activeSubOrgName && activeSubOrgName !== 'All'
                  ? subRes.data.find((s) => s.name?.toLowerCase() === activeSubOrgName.toLowerCase())
                  : null) ||
                (isSubOrgUser ? subRes.data[0] : null);

              if (matchedSub) {
                sellerResolved = true;
                const subGst =
                  matchedSub.gstNumber ||
                  (matchedSub as any).gstin ||
                  (matchedSub as any).taxId ||
                  parentOrg?.gstNumber ||
                  '';
                const subPan =
                  matchedSub.panNumber ||
                  (matchedSub as any).pan ||
                  parentOrg?.panNumber ||
                  '';

                setCompanyDetails({
                  name: matchedSub.name || parentOrg?.name || 'Company',
                  taxId: subGst,
                  pan: subPan,
                  address: matchedSub.address || matchedSub.location || parentOrg?.address || '',
                  email: matchedSub.email || parentOrg?.email || '',
                  phone: matchedSub.phone || matchedSub.whatsapp || parentOrg?.phone || '',
                });
                const subLogo = matchedSub.logo || (matchedSub as any)?.logoUrl || parentOrg?.logo || (parentOrg as any)?.logoUrl;
                if (subLogo) setCompanyLogo(subLogo);
              }
            }
          } catch (e) {
            console.warn('Notice: Could not load sub-org details for NewInvoiceView:', e);
          }
        }

        if (!sellerResolved && parentOrg) {
          setCompanyDetails({
            name: parentOrg.name || 'Organization',
            taxId: parentOrg.gstNumber || '',
            pan: parentOrg.panNumber || '',
            address: parentOrg.address || '',
            email: parentOrg.email || '',
            phone: parentOrg.phone || '',
          });
          const orgLogo = parentOrg.logo || (parentOrg as any)?.logoUrl;
          if (orgLogo) setCompanyLogo(orgLogo);
        }

        // Org Admin: load clients from client API
        try {
          const res = await platformClientApi.getClients({ page: 1, limit: 100, organization_id: orgId || undefined });
          if (isMounted && res.data) {
            setPlatformClients(res.data);
          }
        } catch (err) {
          console.error('Failed to load clients in NewInvoiceView:', err);
        }
      }
    };

    fetchAllData();

    const handleOrgOrSubOrgChanged = () => {
      fetchAllData();
    };

    window.addEventListener('subOrgChanged', handleOrgOrSubOrgChanged);
    window.addEventListener('orgChanged', handleOrgOrSubOrgChanged);
    window.addEventListener('storage', handleOrgOrSubOrgChanged);

    return () => {
      isMounted = false;
      window.removeEventListener('subOrgChanged', handleOrgOrSubOrgChanged);
      window.removeEventListener('orgChanged', handleOrgOrSubOrgChanged);
      window.removeEventListener('storage', handleOrgOrSubOrgChanged);
    };
  }, [isSuperAdmin, isOrgSuperAdmin, currentUser, clientsReload]);

  const mappedPlatformClients: Customer[] = (isSuperAdmin && !isOrgSuperAdmin)
    ? platformOrgs.map((org: any) => ({
      id: org.id,
      name: org.name,
      company: org.name,
      code: org.code || '',
      email: org.email || '',
      phone: org.phone || '',
      location: org.location || '',
      address: org.address || org.location || org.user?.address || '',
      status: 'Active' as const,
      linkedProducts: [],
      gstin: org.gstNumber || '',
      taxId: org.gstNumber || '',
      pan: org.panNumber || org.pan || '',
    }))
    : platformClients.map((client) => ({
      id: client.id,
      name: client.name || client.contactPerson || 'Client',
      company: client.legalName || client.name || 'Client',
      code: (client as any).code || '',
      email: client.email || '',
      phone: client.phone || client.whatsapp || '',
      location: client.address || client.location || '',
      address: client.address || client.location || '',
      status: 'Active' as const,
      linkedProducts: [],
      gstin: client.gstNumber || '',
      taxId: client.gstNumber || '',
      pan: client.panNumber || '',
    }));

  const availableCustomers = mappedPlatformClients.length > 0 ? mappedPlatformClients : commerceCustomers;

  // Subscription plans only supply default HSN / price / GST for line items, so they are fetched the first
  // time those defaults are needed (not when the page opens) and reused afterwards.
  type PlatformPlan = { id: string; name: string; price: number; hsn: string; taxPercent: number; description?: string };
  const platformPlansRequest = useRef<Promise<PlatformPlan[]> | null>(null);
  const loadPlatformPlans = (): Promise<PlatformPlan[]> => {
    if (!platformPlansRequest.current) {
      platformPlansRequest.current = subscriptionPlanApi
        .getSubscriptionPlans({ limit: 100 })
        .then((res) =>
          (res.data || []).map((plan) => ({
            id: plan.id,
            name: plan.name,
            hsn: '998314',
            price: Number(plan.monthlyPrice || plan.annualPrice || 0),
            taxPercent: Number(plan.gstRate) || 18,
            description: plan.description || '',
          }))
        )
        .catch((err) => {
          console.error('Failed to load subscription plans in NewInvoiceView:', err);
          platformPlansRequest.current = null; // retry next time
          return [] as PlatformPlan[];
        });
    }
    return platformPlansRequest.current;
  };

  // Column 2: Client Selection & Dropdown
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isClientDropdownOpen, setIsClientDropdownOpen] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [isAddClientModalOpen, setIsAddClientModalOpen] = useState(false);
  const clientDropdownRef = useRef<HTMLDivElement>(null);
  const hasInitializedCustomerRef = useRef(false);

  useEffect(() => {
    if (!hasInitializedCustomerRef.current && availableCustomers.length > 0) {
      hasInitializedCustomerRef.current = true;
    }
  }, [availableCustomers]);

  // Bank Selector Dropdown State
  const [isBankDropdownOpen, setIsBankDropdownOpen] = useState(false);
  const bankDropdownRef = useRef<HTMLDivElement>(null);

  // Table Line Items Product Dropdown State
  const [openProductDropdownId, setOpenProductDropdownId] = useState<string | null>(null);
  const [dropdownRect, setDropdownRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Client Projects Association & State
  const [clientProjectsMap, setClientProjectsMap] = useState<
    Record<string, Array<{ id: string; name: string; hsn: string; price: number; taxPercent: number; description?: string }>>
  >({});

  const [isAddClientProjectModalOpen, setIsAddClientProjectModalOpen] = useState(false);
  const [targetItemIdForProject, setTargetItemIdForProject] = useState<string | null>(null);
  const [newClientProject, setNewClientProject] = useState({
    name: '',
    hsn: '998314',
    price: 0,
    taxPercent: 18,
    description: '',
  });

  // Get projects associated with the selected client (or live platform plans)
  const getActiveClientProjects = async () => {
    if (selectedCustomer && clientProjectsMap[selectedCustomer.id]?.length) {
      return clientProjectsMap[selectedCustomer.id];
    }
    return loadPlatformPlans();
  };

  const handleSaveClientProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientProject.name?.trim()) {
      showToast('error', 'Project Name Required', 'Please enter a name for the project.');
      return;
    }
    if (!selectedCustomer) {
      showToast('error', 'No Client Selected', 'Please select a client before adding a project.');
      return;
    }

    const createdProj = {
      id: `proj_${Date.now()}`,
      name: newClientProject.name.trim(),
      hsn: newClientProject.hsn?.trim() || '998313',
      price: Number(newClientProject.price) || 0,
      taxPercent: Number(newClientProject.taxPercent) || 18,
      description: newClientProject.description?.trim() || '',
    };

    const currentList = clientProjectsMap[selectedCustomer.id] || (await getActiveClientProjects());
    setClientProjectsMap({
      ...clientProjectsMap,
      [selectedCustomer.id]: [...currentList, createdProj],
    });

    if (targetItemIdForProject) {
      setItems((prev) =>
        prev.map((it) => {
          if (it.id === targetItemIdForProject) {
            return {
              ...it,
              name: createdProj.name,
              hsnCode: createdProj.hsn,
              unitPrice: createdProj.price,
              taxPercent: createdProj.taxPercent,
              description: createdProj.description || '',
            };
          }
          return it;
        })
      );
      setOpenProductDropdownId(null);
    }

    setIsAddClientProjectModalOpen(false);
    setNewClientProject({
      name: '',
      hsn: '998313',
      price: 999,
      taxPercent: 18,
      description: '',
    });
    showToast('success', 'Project Added', `Project "${createdProj.name}" associated with ${selectedCustomer.company}.`);
  };

  // Close dropdowns on outside click and handle scroll/resize for dropdown positioning
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (clientDropdownRef.current && !clientDropdownRef.current.contains(e.target as Node)) {
        setIsClientDropdownOpen(false);
      }
      if (bankDropdownRef.current && !bankDropdownRef.current.contains(e.target as Node)) {
        setIsBankDropdownOpen(false);
      }
      if (companyProductDropdownRef.current && !companyProductDropdownRef.current.contains(e.target as Node)) {
        setIsCompanyProductDropdownOpen(false);
      }
      if (!(e.target as HTMLElement).closest('.product-dropdown-container')) {
        setOpenProductDropdownId(null);
        setDropdownRect(null);
      }
      if (discountTypeRef.current && !discountTypeRef.current.contains(e.target as Node)) {
        setIsDiscountTypeOpen(false);
      }
    };

    const handleScrollOrResize = (e: Event) => {
      // If the scroll happened inside an active dropdown container (user scrolling options), do NOT close it!
      const target = e.target as HTMLElement | null;
      if (target && (target.closest?.('.dropdown-menu') || target.closest?.('.max-h-60'))) {
        return;
      }

      if (openProductDropdownId) {
        setOpenProductDropdownId(null);
        setDropdownRect(null);
      }
      setIsClientDropdownOpen(false);
      setIsBankDropdownOpen(false);
      setIsCompanyProductDropdownOpen(false);
      setIsDiscountTypeOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [openProductDropdownId]);

  // The client dropdown shows the client name (organizations keep showing the company name).
  const clientLabel = (c: { company?: string; name?: string }) =>
    isSuperAdmin && !isOrgSuperAdmin ? c.company || c.name || '' : c.name || c.company || '';

  // Filter clients for dropdown
  const filteredCustomers = availableCustomers.filter((c) => {
    // When the box just shows the already-selected client, list everyone so the selection can be changed.
    const selectedLabel = selectedCustomer ? clientLabel(selectedCustomer) : '';
    const q = (clientSearchQuery === selectedLabel ? '' : clientSearchQuery).toLowerCase();
    return (
      c.company?.toLowerCase().includes(q) ||
      c.name?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      ((c as any).code || '').toLowerCase().includes(q)
    );
  });

  // Section 2: Line Items / Products Breakdown (defaults to one empty line item)
  const [items, setItems] = useState<SaleItem[]>([
    {
      id: `item-${Date.now()}`,
      name: '',
      description: '',
      hsnCode: '998314',
      qty: 0,
      taxPercent: 18,
      unitPrice: 0,
      discountPercent: 0,
      discount: 0,
      discountType: 'amount',
    },
  ]);

  // Discount type state: global for all rows
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount');
  const [isDiscountTypeOpen, setIsDiscountTypeOpen] = useState(false);
  const discountTypeRef = useRef<HTMLTableCellElement>(null);

  // Description prompt state when a product is added or selected
  const [descriptionModalItem, setDescriptionModalItem] = useState<{
    id: string;
    name: string;
    description: string;
  } | null>(null);
  const [tempDescription, setTempDescription] = useState('');


  // Populate data when editing or duplicating an invoice
  useEffect(() => {
    const src = invoiceToEdit || invoiceToDuplicate;
    if (src) {
      if (invoiceToEdit?.invoiceNumber) setInvoiceNumber(invoiceToEdit.invoiceNumber);
      if (invoiceToEdit?.invoiceDate) setInvoiceDate(invoiceToEdit.invoiceDate.split('T')[0]);
      if ((src as any)?.createdAt) {
        setCreatedDate(((src as any).createdAt).split('T')[0]);
      } else if (src?.invoiceDate) {
        setCreatedDate(src.invoiceDate.split('T')[0]);
      }
      if (src?.dueDate && /^\d{4}-\d{2}-\d{2}/.test(src.dueDate)) {
        setDueDate(src.dueDate.split('T')[0]);
      }
      if (src.description) setInvoiceDescription(src.description);
      if (invoiceToEdit?.referenceNumbers?.length) setReferenceNumbers(invoiceToEdit.referenceNumbers);
      if (src.items?.length) {
        // The API keeps only the document's total discount, so restore how each line's discount was typed (% or ₹)
        const savedDiscounts = loadDiscountPrefs(isProforma ? 'proforma' : 'invoice', src.id, src.items.length);
        setItems(
          src.items.map((it, idx) => {
            const saved = savedDiscounts?.[idx];
            const base = {
              id: it.id || `item-${idx + 1}`,
              name: it.name,
              description: it.description || '',
              hsnCode: it.hsnCode || '998313',
              qty: Number(it.qty) || 1,
              taxPercent: Number(it.taxPercent) || 18,
              unitPrice: Number(it.unitPrice) || 0,
            };
            if (saved?.type === 'percent') {
              return { ...base, discountPercent: saved.percent, discount: 0, discountType: 'percent' as const };
            }
            return {
              ...base,
              discountPercent: (it as any).discountPercent || 0,
              discount: Number(it.discount) || 0,
              discountType: (it as any).discountType || ((it as any).discountPercent ? 'percent' : 'amount'),
            };
          })
        );
      }
      if (src.client) {
        setSelectedCustomer(src.client as any);
      }
      if (src.company && !isPlatformAdmin) {
        setCompanyDetails((prev) => ({ ...prev, ...src.company }));
      }
      // Editing: preselect the bank saved on the document (its id is kept even before the bank list has loaded)
      if (src.bank?.id) setSelectedBankId(src.bank.id);
      if (src.bank && src.bank.accountNumber) {
        setBankAccounts((prev) => {
          const exists = prev.find((b) => b.accountNumber === src.bank.accountNumber);
          if (exists) {
            setSelectedBankId(exists.id);
            return prev;
          }
          const loadedBank: BankAccount = {
            id: src.bank.id || `bank_${Date.now()}`,
            bankName: src.bank.bankName || 'Bank Account',
            accountName: src.bank.accountName || '',
            accountNumber: src.bank.accountNumber,
            ifscCode: (src.bank.ifscCode || '').toUpperCase().trim(),
            branchName: src.bank.branchName || '',
            upiId: src.bank.upiId || '',
          };
          setSelectedBankId(loadedBank.id);
          return [...prev, loadedBank];
        });
      }
      if (src.customFields?.length) {
        setCustomInvoiceFields(
          src.customFields.map((cf) => ({
            id: cf.id || `cf_${Date.now()}_${Math.random()}`,
            label: cf.label,
            value: cf.value,
            type: (cf.type as any) || 'text',
          }))
        );
      }
    }
  }, [invoiceToEdit, invoiceToDuplicate]);

  const handleProductChange = async (itemId: string, productName: string) => {
    const activeProjects = await getActiveClientProjects();
    const foundClientProj = activeProjects.find((p) => p.name === productName);

    const defaultHsn = foundClientProj?.hsn || '998313';
    const defaultPrice = foundClientProj?.price || 499;
    const defaultTax = foundClientProj?.taxPercent || 18;

    setItems((prev) =>
      prev.map((it) => {
        if (it.id === itemId) {
          return {
            ...it,
            name: productName,
            hsnCode: it.hsnCode || defaultHsn,
            unitPrice: defaultPrice,
            taxPercent: defaultTax,
            description: it.description || '',
          };
        }
        return it;
      })
    );
  };

  const handleSaveDescription = () => {
    if (descriptionModalItem) {
      updateItem(descriptionModalItem.id, 'description', tempDescription);
      setDescriptionModalItem(null);
      showToast('success', 'Description Saved', 'Product description updated.');
    }
  };

  const handleAddItem = () => {
    const newItem: SaleItem = {
      id: `item-${Date.now()}`,
      name: '',
      description: '',
      hsnCode: '998314',
      qty: 0,
      taxPercent: 18,
      unitPrice: 0,
      discountPercent: 0,
      discount: 0,
      discountType: 'amount',
    };
    setItems((prev) => [...prev, newItem]);
    showToast('info', 'Line Item Added', 'New line item added. Select or enter item details.');
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    showToast('info', 'Item Removed', 'Line item removed.');
  };

  const updateItem = (id: string, field: keyof SaleItem, value: any) => {
    setItems(
      items.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, [field]: value };
        const qty = Math.max(0, Number(updated.qty) || 0);
        const rate = Math.max(0, Number(updated.unitPrice) || 0);
        const gross = qty * rate;

        if (field === 'discountPercent') {
          updated.discountType = 'percent';
          updated.discountPercent = Math.max(0, Math.min(100, Number(value) || 0));
          updated.discount = 0;
        } else if (field === 'discount') {
          updated.discountType = 'amount';
          updated.discount = Math.max(0, Math.min(gross, Number(value) || 0));
          updated.discountPercent = 0;
        }

        return updated;
      })
    );
  };

  // Helper to get effective discount amount of a line item
  const getItemDiscountAmount = (it: SaleItem): number => {
    const gross = (Number(it.qty) || 0) * (Number(it.unitPrice) || 0);
    if (it.discountType === 'percent') {
      const p = Number(it.discountPercent) || 0;
      return gross > 0 && p > 0 ? parseFloat(((gross * p) / 100).toFixed(2)) : 0;
    }
    return Math.min(gross, Number(it.discount) || 0);
  };

  // Section 2 Calculation (Subtotal, Discount, GST, Rounding, Grand Total)
  // Rounding adjustment UI removed: no round-off is applied.
  const roundMode: 'none' | 'up' | 'down' = 'none';
  const subtotal = items.reduce((acc, item) => acc + (Number(item.qty) || 0) * (Number(item.unitPrice) || 0), 0);
  const totalDiscount = items.reduce((acc, item) => acc + getItemDiscountAmount(item), 0);
  const taxableAmount = Math.max(0, subtotal - totalDiscount);
  const taxTotal = items.reduce((acc, item) => {
    const itemSub = (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
    const itemDisc = getItemDiscountAmount(item);
    const itemTaxable = Math.max(0, itemSub - itemDisc);
    return acc + (itemTaxable * (Number(item.taxPercent) || 0)) / 100;
  }, 0);
  const cgstAmount = taxTotal / 2;
  const sgstAmount = taxTotal / 2;
  const igstAmount = taxTotal;

  const rawGrandTotal = taxableAmount + taxTotal;
  const roundUpDiff = rawGrandTotal % 1 === 0 ? 0 : Math.ceil(rawGrandTotal) - rawGrandTotal;
  const roundDownDiff = rawGrandTotal % 1 === 0 ? 0 : Math.floor(rawGrandTotal) - rawGrandTotal;
  const roundOffAmount =
    0;
  const grandTotal = rawGrandTotal + roundOffAmount;

  // Live Existing Invoices
  const [existingInvoices, setExistingInvoices] = useState<InvoiceApiItem[]>([]);
  const [isLoadingExistingInvoices, setIsLoadingExistingInvoices] = useState(false);

  const handleOpenExistingInvoicesModal = async () => {
    setIsExistingInvoiceModalOpen(true);
    setIsLoadingExistingInvoices(true);
    try {
      const res = await invoiceApi.getInvoices({ limit: 50, sortBy: 'createdAt', sortOrder: 'desc' });
      if (res.data) {
        setExistingInvoices(res.data);
      }
    } catch (err) {
      console.error('Failed to load existing invoices:', err);
    } finally {
      setIsLoadingExistingInvoices(false);
    }
  };

  const handleSelectExistingInvoice = (inv: InvoiceApiItem) => {
    setInvoiceNumber(inv.invoiceNumber);
    setInvoiceDate(inv.invoiceDate ? inv.invoiceDate.split('T')[0] : new Date().toISOString().split('T')[0]);
    const foundClient = availableCustomers.find(
      (c) => c.id === inv.customerId || (c.company || '').toLowerCase() === (inv.customerName || '').toLowerCase()
    ) || null;
    if (foundClient) {
      setSelectedCustomer(foundClient);
    }
    setInvoiceDescription(inv.notes || `Recurring sales invoice for ${inv.customerName} - Order ref #${inv.invoiceNumber}`);
    setReferenceNumbers([inv.sourceId ? `REF-${inv.sourceId.slice(0, 8)}` : `REF-${inv.invoiceNumber}`]);
    if (inv.items && inv.items.length > 0) {
      setItems(
        inv.items.map((it, idx) => ({
          id: it.id || `item_${idx + 1}`,
          name: it.title || it.itemDescription || it.itemId || `Line Item ${idx + 1}`,
          description: it.itemDescription || '',
          hsnCode: it.hsnCode || '998314',
          qty: Number(it.quantity) || 1,
          unitPrice: Number(it.unitPrice) || 0,
          taxPercent: Number(it.gstPercent) || 18,
          discount: 0,
        }))
      );
    }
    setSaleMode('existing');
    setIsExistingInvoiceModalOpen(false);
    showToast('success', 'Invoice Loaded', `Loaded existing invoice "${inv.invoiceNumber}".`);
  };

  const handleAddNewSaleReset = () => {
    setSaleMode('new');
    setInvoiceNumber('');
    setManualNumber('');
    setInvoiceDate(new Date().toISOString().split('T')[0]);
    setInvoiceDescription('');
    setReferenceNumbers(['']);
    setSelectedCustomer(null);
    setClientSearchQuery('');
    setItems([]);
    showToast('info', 'New Sale Initialized', 'Ready to configure a new sale invoice.');
  };

  return (
    <div className="space-y-6">
      {/* Top Full-Page Navigation Header when in Duplicate / Convert Mode */}
      {invoiceToDuplicate && !invoiceToEdit && (
        <div className="bg-primary rounded-2xl shadow-md p-5 sm:p-6 flex items-center justify-between gap-4 text-white">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate(isProforma ? '/proforma/invoices' : '/sales/invoices')}
              className="inline-flex items-center justify-center gap-2 h-10 px-4.5 bg-white text-primary-text hover:bg-slate-100 rounded-xl text-sm font-bold transition-all cursor-pointer shadow-sm hover:shadow-md hover:scale-[1.02] active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4 text-primary-text stroke-[2.5]" />
              <span>Back</span>
            </button>
            <span className="text-white/30 text-lg">|</span>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                {convertedFromQuoteNumber
                  ? 'Convert to Proforma Invoice'
                  : convertedFromProformaNumber
                    ? 'Convert to Invoice'
                    : isProforma
                      ? 'Duplicate Proforma Invoice'
                      : 'Duplicate Invoice'}
              </h1>
              <p className="text-xs sm:text-sm text-white/80 font-medium mt-0.5">
                {convertedFromQuoteNumber
                  ? `Converted from quotation #${convertedFromQuoteNumber}. Review the details and save to create proforma invoice.`
                  : convertedFromProformaNumber
                    ? `Converted from proforma invoice #${convertedFromProformaNumber}. Review the details and save to create invoice.`
                    : `Copied from #${invoiceToDuplicate.invoiceNumber}. Review the details and save to create a new one.`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Top Full-Page Navigation Header when in Edit Mode */}
      {invoiceToEdit && (
        <div className="bg-primary rounded-2xl shadow-md p-5 sm:p-6 flex items-center justify-between gap-4 text-white">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate(isProforma ? '/proforma/invoices' : '/sales/invoices')}
              className="inline-flex items-center justify-center gap-2 h-10 px-4.5 bg-white text-primary-text hover:bg-slate-100 rounded-xl text-sm font-bold transition-all cursor-pointer shadow-sm hover:shadow-md hover:scale-[1.02] active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4 text-primary-text stroke-[2.5]" />
              <span>Back</span>
            </button>
            <span className="text-white/30 text-lg">|</span>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                {isProforma ? 'Edit Proforma Invoice' : 'Edit Invoice'}
              </h1>
              <p className="text-xs sm:text-sm text-white/80 font-medium mt-0.5">
                Update and reconfigure formal {isProforma ? 'proforma invoice' : 'invoice'} #{invoiceToEdit.invoiceNumber}.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1ST SECTION: 2 SEPARATE ATTRACTIVE CARDS (Left: Sale Configuration, Right: Client Info) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* ===================================================================== */}
        {/* CARD 1 (LEFT): Sale Configuration & Seller Details */}
        {/* ===================================================================== */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 overflow-hidden flex flex-col">
          {/* Card Header */}
          <div className="px-7 py-4.5 bg-primary text-white flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
            <div className="flex items-center gap-6">
              <h2 className="text-base font-bold text-white tracking-tight whitespace-nowrap">
                Company Details
              </h2>
            </div>
            {isPlatformAdmin && (
            <button
              type="button"
              disabled={isSavingCompany}
              onClick={async () => {
                if (isEditingCompany && isPlatformAdmin) {
                  if (await saveSuperAdminCompany()) setIsEditingCompany(false);
                  return;
                }
                setIsEditingCompany(!isEditingCompany);
              }}
              className="h-8 px-3.5 bg-white hover:bg-slate-100 text-slate-800 border border-transparent rounded-xl text-xs font-bold shadow-xs hover:shadow transition-all duration-200 cursor-pointer select-none active:scale-[0.98]"
            >
              {isSavingCompany ? 'Saving...' : isEditingCompany ? 'Done' : 'Edit'}
            </button>
            )}
          </div>

          {/* Card Body */}
          <div className="p-8 space-y-8 flex-1">
            {/* 1. Current Company & its details */}
            <div className="space-y-4">
              {!isEditingCompany ? (
                <div className="flex items-start justify-between mb-2">
                  <div className="space-y-3.5 text-[13px] flex-1">
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">Company Logo</span>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-700 mr-1">:</span>
                        {companyLogo ? (
                          <img
                            src={companyLogo}
                            alt="Company Logo"
                            className="h-14 sm:h-16 max-w-[200px] object-contain rounded"
                          />
                        ) : (
                          <span className="text-slate-400 italic text-xs">No logo set</span>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">Company Name</span>
                      <span className="text-slate-700">: {companyDetails.name}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">GSTIN / Tax ID</span>
                      <span className="text-slate-700">: {companyDetails.taxId || '—'}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">PAN Number</span>
                      <span className="text-slate-700">: {(companyDetails as any).pan || '—'}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">Phone Number</span>
                      <span className="text-slate-700">: {formatPhoneNumber(companyDetails.phone)}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">Email</span>
                      <span className="text-slate-700">: {companyDetails.email}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-start">
                      <span className="font-bold text-slate-800">Company Address</span>
                      <span className="text-slate-700 leading-relaxed">: {companyDetails.address}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5 pt-1 text-sm">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Company Logo</label>
                    <div className="mt-1.5 flex items-center gap-3">
                      {companyLogo ? (
                        <img
                          src={companyLogo}
                          alt="Company Logo"
                          className="h-10 object-contain border border-slate-200 rounded-lg p-1 bg-white"
                        />
                      ) : (
                        <span className="text-xs text-slate-400 italic">No logo selected</span>
                      )}
                      {isPlatformAdmin ? (
                        <>
                          <input
                            ref={companyLogoFileRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={handleCompanyLogoFile}
                          />
                          <button
                            type="button"
                            onClick={() => companyLogoFileRef.current?.click()}
                            className="px-3 py-1.5 text-xs font-bold text-primary-text bg-purple-50 hover:bg-purple-100 rounded-lg cursor-pointer"
                          >
                            Change Logo
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Company Name</label>
                    <input
                      type="text"
                      value={companyDetails.name}
                      onChange={(e) => setCompanyDetails({ ...companyDetails, name: e.target.value })}
                      className="w-full mt-1.5 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tax ID / GSTIN</label>
                    <input
                      type="text"
                      value={companyDetails.taxId}
                      onChange={(e) => setCompanyDetails({ ...companyDetails, taxId: e.target.value })}
                      className="w-full mt-1.5 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">PAN Number</label>
                    <input
                      type="text"
                      value={(companyDetails as any).pan || ''}
                      onChange={(e) => setCompanyDetails({ ...companyDetails, pan: e.target.value } as any)}
                      className="w-full mt-1.5 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Registered Address</label>
                    <input
                      type="text"
                      value={companyDetails.address}
                      onChange={(e) => setCompanyDetails({ ...companyDetails, address: e.target.value })}
                      className="w-full mt-1.5 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Phone Number</label>
                    <input
                      type="text"
                      value={companyDetails.phone}
                      onChange={(e) => setCompanyDetails({ ...companyDetails, phone: e.target.value })}
                      className="w-full mt-1.5 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Email Address</label>
                    <input
                      type="email"
                      value={companyDetails.email}
                      onChange={(e) => setCompanyDetails({ ...companyDetails, email: e.target.value })}
                      className="w-full mt-1.5 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                    />
                  </div>

                </div>
              )}
            </div>

            {/* 2. Invoice Metadata Dynamic Fields */}
            <div className="space-y-4 pt-1">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {isProforma ? 'Proforma Invoice Metadata & Fields' : 'Invoice Metadata & Fields'}
                </span>
              </div>

              {/* Vertical Form Fields */}
              <div className="space-y-2">
                <div className="grid grid-cols-[140px_1fr] gap-3 items-center">
                  <label className="text-[12px] font-bold text-slate-800">
                    {isProforma ? 'Proforma Serial Number' : 'Invoice Serial Number'}
                  </label>
                  <input
                    type="text"
                    value={invoiceNumber || (isNumberSourceReady ? previewSerialNumber : '')}
                    readOnly
                    disabled
                    placeholder="Auto-generated"
                    className="w-full max-w-[240px] h-8 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 outline-none shadow-2xs font-mono cursor-not-allowed select-none"
                  />
                </div>

                <div className="grid grid-cols-[140px_1fr] gap-3 items-center">
                  <label className="text-[12px] font-bold text-slate-800">
                    {isProforma ? 'Proforma Number' : 'Invoice Number'}
                  </label>
                  <ManualDocNumberInput
                    moduleKey={isProforma ? 'proforma' : 'invoice'}
                    suite={isPlatformAdmin ? 'PLATFORM' : 'CLIENT_MANAGEMENT'}
                    stripOrganizationHeader={isPlatformAdmin}
                    value={manualNumber}
                    onChange={setManualNumber}
                    sanitizeSuffix={sanitizeDocumentNumberInput}
                    placeholder="Enter number"
                    size="sm"
                    className="w-full max-w-[240px] h-8! shadow-2xs"
                  />
                </div>

                <div className="grid grid-cols-[140px_1fr] gap-3 items-center">
                  <label className="text-[12px] font-bold text-slate-800">
                    {isProforma ? 'Proforma Date' : 'Invoice Date'} <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full max-w-[240px] h-8 px-2.5 bg-white border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/10 rounded-lg text-xs font-semibold text-slate-800 outline-none transition-all shadow-2xs"
                  />
                </div>

                <div className="grid grid-cols-[140px_1fr] gap-3 items-center">
                  <label className="text-[12px] font-bold text-slate-800">
                    Created Date <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="date"
                    value={createdDate}
                    onChange={(e) => setCreatedDate(e.target.value)}
                    className="w-full max-w-[240px] h-8 px-2.5 bg-white border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/10 rounded-lg text-xs font-semibold text-slate-800 outline-none transition-all shadow-2xs"
                  />
                </div>

                <div className="grid grid-cols-[140px_1fr] gap-3 items-center">
                  <label className="text-[12px] font-bold text-slate-800">
                    Due Date <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full max-w-[240px] h-8 px-2.5 bg-white border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/10 rounded-lg text-xs font-semibold text-slate-800 outline-none transition-all shadow-2xs"
                  />
                </div>

                <div className="grid grid-cols-[140px_1fr] gap-3 items-center">
                  <label className="text-[12px] font-bold text-slate-800">Reference Number</label>
                  <input
                    type="text"
                    value={referenceNumbers[0] || ''}
                    readOnly
                    placeholder="Auto-generated"
                    className="w-full max-w-[240px] h-8 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 outline-none cursor-not-allowed shadow-2xs"
                  />
                </div>
              </div>

              {customInvoiceFields.length > 0 && (
                <div className="space-y-3.5 text-[13px]">
                  {customInvoiceFields.map((field) => (
                    <div key={field.id} className="grid grid-cols-[140px_1fr] gap-2 items-center group">
                      <span className="font-bold text-slate-800">{field.label}</span>
                      <div className="text-slate-700 flex items-center justify-between">
                        <span>: {field.value}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomInvoiceFields(customInvoiceFields.filter(f => f.id !== field.id));
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-all cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {isAddFieldModalOpen && (
                <div className="flex items-start gap-3 mt-2">
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={newFieldLabel}
                      onChange={(e) => setNewFieldLabel(e.target.value)}
                      placeholder="Field Label"
                      autoFocus
                      className="w-full h-11 px-4 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all shadow-2xs"
                    />
                    <input
                      type="text"
                      value={newFieldValue}
                      onChange={(e) => setNewFieldValue(e.target.value)}
                      placeholder="Value"
                      className="w-full h-11 px-4 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all shadow-2xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewFieldLabel('');
                      setNewFieldValue('');
                      setIsAddFieldModalOpen(false);
                    }}
                    className="p-2.5 mt-1 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* CARD 2 (RIGHT): Client / Customer Assignment & Billing Info */}
        {/* ===================================================================== */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col">
          {/* Card Header */}
          <div className="px-7 py-4.5 bg-primary text-white flex items-center justify-between rounded-t-2xl">
            <div className="flex items-center gap-3.5">
              <h2 className="text-base font-bold text-white tracking-tight">
                {isSuperAdmin && !isOrgSuperAdmin ? 'Bill To / Organization Details' : 'Bill To / Customer Details'}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {!(isSuperAdmin && !isOrgSuperAdmin) && (
                <button
                  type="button"
                  onClick={() => setIsAddClientModalOpen(true)}
                  className="h-8 px-3.5 bg-white hover:bg-slate-50 text-primary-text border border-transparent rounded-xl text-xs font-bold shadow-xs hover:shadow transition-all duration-200 cursor-pointer select-none active:scale-[0.98] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  Add Client
                </button>
              )}
              {selectedCustomer && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomer(null);
                    setClientSearchQuery('');
                    setIsClientDropdownOpen(false);
                  }}
                  className="h-8 px-3.5 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-600 border border-transparent rounded-xl text-xs font-bold shadow-xs hover:shadow transition-all duration-200 cursor-pointer select-none active:scale-[0.98]"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Card Body */}
          <div className="p-8 space-y-8 flex-1 flex flex-col">
            {/* Organizations/Clients Searchable Dropdown */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {isSuperAdmin && !isOrgSuperAdmin ? 'Organization' : 'Client / Customer'} <span className="text-rose-500">*</span>
                </label>
              </div>

              <div className="relative" ref={clientDropdownRef}>
                {/* Single Combined Search & Dropdown Input Box */}
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none" />
                  <input
                    type="text"
                    value={isClientDropdownOpen ? clientSearchQuery : (selectedCustomer ? clientLabel(selectedCustomer) : clientSearchQuery)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setClientSearchQuery(val);
                      if (!isClientDropdownOpen) setIsClientDropdownOpen(true);
                      if (selectedCustomer && val !== clientLabel(selectedCustomer)) {
                        setSelectedCustomer(null);
                      }
                    }}
                    onFocus={() => {
                      setIsClientDropdownOpen(true);
                      if (selectedCustomer && !clientSearchQuery) {
                        setClientSearchQuery(clientLabel(selectedCustomer));
                      }
                    }}
                    placeholder={isSuperAdmin && !isOrgSuperAdmin ? "Search or select organization..." : "Search or select client / customer..."}
                    className={`w-full h-11 pl-11 pr-16 bg-white border rounded-xl text-sm font-semibold transition-all shadow-2xs outline-none ${isClientDropdownOpen
                      ? 'border-primary ring-4 ring-primary/10 text-slate-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-800'
                      }`}
                  />
                  <div className="absolute right-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsClientDropdownOpen(!isClientDropdownOpen)}
                      className="p-1 text-slate-400 hover:text-primary-text transition-colors cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${isClientDropdownOpen ? 'rotate-180 text-primary-text' : ''
                          }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Dropdown Menu Popup: Direct List of Organizations / Clients */}
                {isClientDropdownOpen && (
                  <div className="dropdown-menu absolute left-0 right-0 top-full mt-2 z-50 bg-white rounded-xl border border-slate-200 shadow-xl p-1.5 animate-in fade-in zoom-in-95 duration-100">
                    <div className="max-h-60 overflow-y-auto space-y-1">
                      {filteredCustomers.length === 0 ? (
                        <div className="py-4 text-center text-xs text-slate-400">
                          {isSuperAdmin && !isOrgSuperAdmin
                            ? `No matching organizations found for "${clientSearchQuery}".`
                            : `No matching clients found for "${clientSearchQuery}".`}
                        </div>
                      ) : (
                        filteredCustomers.map((cust) => {
                          const isSelected = selectedCustomer?.id === cust.id;
                          const displayName = clientLabel(cust);
                          return (
                            <button
                              key={cust.id}
                              type="button"
                              onClick={() => {
                                setSelectedCustomer(cust);
                                setClientSearchQuery(displayName);
                                setIsClientDropdownOpen(false);
                              }}
                              className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs transition-all cursor-pointer flex items-center justify-between gap-3 ${isSelected
                                ? 'bg-primary/10 text-primary-text font-bold'
                                : 'hover:bg-slate-50 text-slate-800 font-medium'
                                }`}
                            >
                              <span className="truncate block font-semibold text-slate-800">
                                {displayName}
                                {(cust as any).code ? ` (${(cust as any).code})` : ''}
                              </span>
                              {isSelected && (
                                <Check className="w-4 h-4 text-primary-text stroke-[2.5] shrink-0" />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Selected Organization / Client Card Details or Empty State */}
            {selectedCustomer ? (
              <div className="pt-2 flex-1 flex flex-col justify-between">
                <div>
                  <div className="space-y-3.5 text-[13px]">
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">{isSuperAdmin && !isOrgSuperAdmin ? 'Organization' : 'Company Name'}</span>
                      <span className="text-slate-700 font-semibold">: {selectedCustomer.company || selectedCustomer.name}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">GSTIN / Tax ID</span>
                      <span className="text-slate-700">: {(selectedCustomer as any).gstin || (selectedCustomer as any).taxId || 'N/A'}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">PAN Number</span>
                      <span className="text-slate-700">: {(selectedCustomer as any).pan || 'N/A'}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">Phone Number</span>
                      <span className="text-slate-700">: {formatPhoneNumber(selectedCustomer.phone) || 'N/A'}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">Email</span>
                      <span className="text-slate-700">: {selectedCustomer.email || 'N/A'}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-start">
                      <span className="font-bold text-slate-800">Company Address</span>
                      <span className="text-slate-700 leading-relaxed">: {selectedCustomer.address || (selectedCustomer as any).location || 'N/A'}</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-sm text-slate-400 font-medium">
                {isSuperAdmin && !isOrgSuperAdmin ? 'No organization selected' : 'No client selected'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2ND SECTION: SALE PRODUCTS / INVOICE ITEMS BREAKDOWN */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="px-6 lg:px-8 pt-6">
          <label className="text-xs sm:text-[13px] font-bold text-slate-700 block">
            Add Items &amp; Pricing Details
          </label>
        </div>

        {/* Line Items Table with Roomy Rows & Requested Column Headers */}
        <div style={{ borderRadius: '4px' }} className="bg-white !rounded-[4px] border border-slate-200 shadow-sm mt-3 mx-6 lg:mx-8">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm table-fixed min-w-[1040px] border-collapse border border-slate-200">
              <colgroup>
                <col className="w-auto min-w-[250px]" />
                <col className="w-[100px]" />
                <col className="w-[75px]" />
                <col className="w-[90px]" />
                <col className="w-[115px]" />
                <col className="w-[85px]" />
                <col className="w-[115px]" />
                <col className="w-[115px]" />
                <col className="w-[75px]" />
              </colgroup>
              <thead>
                <tr className="bg-primary border-b border-primary/30 text-[11px] font-bold uppercase tracking-wider text-white">
                  <th rowSpan={2} className="px-5 py-3 text-left border border-primary/30 bg-primary text-white align-middle">Projects</th>
                  <th rowSpan={2} className="px-2 py-3 text-center border border-primary/30 bg-primary text-white align-middle">HSN Code</th>
                  <th rowSpan={2} className="px-2 py-3 text-center border border-primary/30 bg-primary text-white align-middle">Qty</th>
                  <th rowSpan={2} className="px-2 py-3 text-center border border-primary/30 bg-primary text-white align-middle">GST (%)</th>
                  <th rowSpan={2} className="px-2 py-3 text-center border border-primary/30 bg-primary text-white align-middle">Price</th>
                  <th colSpan={2} className="px-2 py-1.5 text-center border border-primary/30 bg-primary text-white">
                    <span className="text-[11px] font-bold">DISCOUNT</span>
                  </th>
                  <th rowSpan={2} className="px-2 py-3 text-center border border-primary/30 bg-primary text-white align-middle">Total</th>
                  <th rowSpan={2} className="px-2 py-3 text-center border border-primary/30 bg-primary text-white align-middle">Action</th>
                </tr>
                <tr className="bg-primary text-[10px] font-bold text-purple-200 tracking-wider uppercase">
                  <th className="py-1.5 px-1 text-center border border-primary/30 bg-primary">%</th>
                  <th className="py-1.5 px-2 text-center border border-primary/30 bg-primary">AMOUNT</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-sm text-slate-400 font-medium bg-slate-50/20">
                      No items added yet. Click "+ Add Item" below to add line items.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const lineSubtotal = (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
                    const lineDiscount = getItemDiscountAmount(item);
                    const lineTaxable = Math.max(0, lineSubtotal - lineDiscount);
                    const lineTax = (lineTaxable * (Number(item.taxPercent) || 0)) / 100;
                    const lineTotal = lineTaxable + lineTax;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* 1. Item / Service Name (free-text title) */}
                        <td className="px-4 py-4 align-top border border-slate-200">
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                              placeholder="Enter item / service title"
                              maxLength={200}
                              className="w-full h-10 px-3.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-3 focus:ring-primary/10 rounded-xl text-xs font-semibold text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition-all shadow-2xs"
                            />

                            <input
                              type="text"
                              placeholder="+ Add Description (optional)..."
                              value={item.description || ''}
                              onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                              className="w-full px-2 py-0.5 text-[11px] text-slate-500 placeholder:text-slate-400 bg-transparent border-0 focus:ring-0 outline-none"
                            />
                          </div>
                        </td>

                        {/* 2. HSN Code */}
                        <td className="px-2 py-4 align-top border border-slate-200">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={item.hsnCode || ''}
                            onChange={(e) => updateItem(item.id, 'hsnCode', sanitizeHsnCodeInput(e.target.value))}
                            placeholder="998314"
                            className="w-full h-10 px-2 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-center text-slate-800 focus:border-primary focus:ring-3 focus:ring-primary/10 outline-none shadow-2xs transition-all"
                          />
                        </td>

                        {/* 3. Quantity */}
                        <td className="px-2 py-4 align-top border border-slate-200">
                          <input
                            type="number"
                            min="1"
                            value={item.qty}
                            onKeyDown={(e) => { if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault(); }}
                            onChange={(e) => updateItem(item.id, 'qty', Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-full h-10 px-2 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs font-bold text-center text-slate-900 focus:border-primary focus:ring-3 focus:ring-primary/10 outline-none shadow-2xs transition-all"
                          />
                        </td>

                        {/* 4. GST (%) */}
                        <td className="px-2 py-4 align-top border border-slate-200">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={item.taxPercent}
                            onKeyDown={(e) => { if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault(); }}
                            onChange={(e) => updateItem(item.id, 'taxPercent', Math.max(0, parseFloat(e.target.value) || 0))}
                            className="w-full h-10 px-2 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-center text-slate-800 focus:border-primary focus:ring-3 focus:ring-primary/10 outline-none shadow-2xs transition-all"
                          />
                        </td>

                        {/* 5. Price (₹) */}
                        <td className="px-2 py-4 align-top border border-slate-200">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.unitPrice}
                            onKeyDown={(e) => { if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault(); }}
                            onChange={(e) => updateItem(item.id, 'unitPrice', Math.max(0, parseFloat(e.target.value) || 0))}
                            className="w-full h-10 px-2 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs font-bold text-center text-slate-900 focus:border-primary focus:ring-3 focus:ring-primary/10 outline-none shadow-2xs transition-all"
                          />
                        </td>

                        {/* 6. Discount (%) */}
                        <td className="px-1.5 py-4 align-top border border-slate-200">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            placeholder="0"
                            value={item.discountPercent === 0 ? '' : (item.discountPercent ?? '')}
                            onKeyDown={(e) => { if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault(); }}
                            onChange={(e) => updateItem(item.id, 'discountPercent', Number(e.target.value))}
                            className="w-full h-10 px-1 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-center text-slate-800 focus:border-primary focus:ring-3 focus:ring-primary/10 outline-none shadow-2xs transition-all"
                          />
                        </td>

                        {/* 7. Discount (Amount) */}
                        <td className="px-1.5 py-4 align-top border border-slate-200">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="0.00"
                            value={item.discount === 0 ? '' : (item.discount ?? '')}
                            onKeyDown={(e) => { if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault(); }}
                            onChange={(e) => updateItem(item.id, 'discount', Number(e.target.value))}
                            className="w-full h-10 px-2 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-center text-slate-800 focus:border-primary focus:ring-3 focus:ring-primary/10 outline-none shadow-2xs transition-all"
                          />
                        </td>

                        {/* 8. Total (₹) */}
                        <td className="px-2 py-4 align-top border border-slate-200">
                          <div className="h-10 flex items-center justify-center">
                            <span className="inline-flex items-center justify-center px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100/90 font-bold text-xs shadow-2xs font-sans min-w-[90px] text-center">
                              ₹{lineTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                        </td>

                        {/* 9. Action */}
                        <td className="px-2 py-4 align-top border border-slate-200">
                          <div className="h-10 flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-100 transition-all cursor-pointer"
                              title="Delete Line Item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-6 lg:px-8 pt-4 pb-6">
          <button
            type="button"
            onClick={handleAddItem}
            style={{ borderRadius: '4px' }}
            className="h-11 px-6 bg-primary hover:bg-primary text-white !rounded-[4px] text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Item</span>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* BILLING FOOTER: BANK PAYMENT DETAILS (LEFT) & INVOICE SUMMARY (RIGHT) */}
        {/* ========================================================================= */}
        <div className="p-6 lg:p-8 bg-paper border-t border-slate-100">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* ===================================================================== */}
            {/* LEFT: Bank Account Details field & Visible Details (7 cols) */}
            {/* ===================================================================== */}
            <div className="lg:col-span-7 max-w-md space-y-5">
              <div>
                <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                  Bank Account Details
                </label>
                <CustomSelect
                  value={selectedBank?.id || ''}
                  onChange={(val) => {
                    const matched = bankAccounts.find((b) => b.id === val);
                    if (matched) {
                      setSelectedBankId(matched.id);
                      setBankAccountDetails(matched.bankName);
                    }
                  }}
                  options={bankAccounts.map((b) => ({
                    value: b.id,
                    label: b.bankName,
                    onView: () => setViewingBank(b),
                    onDelete: () => handleDeleteBank(b.id, b.bankName),
                  }))}
                  placeholder="Select Bank Account"
                  optionVariant="strong"
                  addLabel="Add Bank Account"
                  onAdd={() => {
                    setBankErrors({});
                    setIsAddBankModalOpen(true);
                  }}
                />
              </div>

              {/* Selected Bank Details Display */}
              {selectedBank && (
                <div className="pt-6 space-y-4 text-[13px]">
                  <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                    <span className="font-bold text-slate-800">Account Name</span>
                    <span className="text-slate-700">: {selectedBank.accountName || companyDetails.name || 'Yaa Creations'}</span>
                  </div>
                  <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                    <span className="font-bold text-slate-800">Account Number</span>
                    <span className="text-slate-700">: {selectedBank.accountNumber}</span>
                  </div>
                  {selectedBank.ifscCode && (
                    <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                      <span className="font-bold text-slate-800">IFSC</span>
                      <span className="text-slate-700 uppercase">: {selectedBank.ifscCode}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                    <span className="font-bold text-slate-800">Account Type</span>
                    <span className="text-slate-700">: {selectedBank.accountType || 'Current'}</span>
                  </div>
                  <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                    <span className="font-bold text-slate-800">Bank</span>
                    <span className="text-slate-700">: {selectedBank.bankName}</span>
                  </div>
                </div>
              )}
            </div>

            {/* ===================================================================== */}
            {/* RIGHT CARD: Invoice Summary (5 cols) */}
            {/* ===================================================================== */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-300 overflow-hidden flex flex-col">
              {/* Header */}
              <div className="px-7 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/40">
                <div className="flex items-center gap-3.5">
                  <h2 className="text-base font-bold text-slate-900 tracking-tight">
                    Invoice Summary
                  </h2>
                </div>
              </div>

              {/* Body */}
              <div className="p-7 space-y-5 flex-1">
                {/* Subtotal & Discount */}
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between text-slate-600 font-medium">
                    <span>Sub Total:</span>
                    <span className="font-bold text-slate-900 text-sm">
                      ₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600 font-medium">
                    <span>Discount:</span>
                    <span className={`font-bold text-sm ${totalDiscount > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                      {totalDiscount > 0 ? `-₹${totalDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₹0.00'}
                    </span>
                  </div>

                </div>

                {/* GST Tax Breakdown */}
                <div className="pt-3 pb-2 border-t border-slate-100 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between text-slate-600 font-medium">
                    <span>CGST:</span>
                    <span className="font-bold text-slate-900">₹{cgstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 font-medium">
                    <span>SGST:</span>
                    <span className="font-bold text-slate-900">₹{sgstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-700 font-bold pt-2 border-t border-dashed border-slate-200/80">
                    <span>Total GST:</span>
                    <span className="font-bold text-slate-900">₹{taxTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>

                {/* Grand Total Banner */}
                <div className="p-4 bg-blue-50/80 border border-blue-200 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs text-blue-600 block uppercase tracking-wider">Grand Total</span>
                    <span className="text-xs text-slate-500 font-medium">Net payable amount</span>
                  </div>
                  <span className="font-bold text-lg text-blue-600">
                    ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                {/* Action Button */}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={async () => {
                    if (!selectedCustomer) {
                      showToast('error', 'Select Client', 'Please select or add a client in the Client card first.');
                      return;
                    }
                    if (items.length === 0) {
                      showToast('error', 'No Line Items', 'Please add at least one product or service line item.');
                      return;
                    }
                    if (items.some((it) => !it.name?.trim())) { showToast('error', 'Missing Item Title', 'Please enter a title for every line item.'); return; }
                    if (items.some((it) => !(Number(it.qty) > 0))) { showToast('error', 'Quantity Required', 'Please enter a quantity greater than 0 for every line item.'); return; }
                    if (items.some((it) => !(Number(it.unitPrice) > 0))) { showToast('error', 'Price Amount Required', 'Please enter a price amount greater than 0 for every line item.'); return; }
                    if (!createdDate) { showToast('error', 'Created Date Required', 'Please provide a valid created date.'); return; }
                    if (!invoiceDate) { showToast('error', isProforma ? 'Proforma Date Required' : 'Invoice Date Required', 'Please provide an invoice date.'); return; }
                    if (!dueDate) { showToast('error', 'Due Date Required', 'Please provide a due date.'); return; }

                    // The Invoice / Proforma Number must be unique: it can't repeat another document's number or serial number
                    const typedRaw = manualNumber.trim();
                    if (typedRaw && !isValidDocumentNumber(typedRaw)) {
                      showToast(
                        'error',
                        isProforma ? 'Invalid Proforma Number' : 'Invalid Invoice Number',
                        DOCUMENT_NUMBER_ERROR_MESSAGE
                      );
                      return;
                    }
                    const typedNumber = typedRaw.toLowerCase();
                    if (typedNumber) {
                      const existing = ((isProforma ? existingProformasQuery.data?.data : existingInvoicesQuery.data?.data) || []) as any[];
                      const duplicate = existing.some((d) => {
                        if (d.id === invoiceToEdit?.id) return false;
                        const serial = String((isProforma ? d.proformaNumber : d.invoiceNumber) || '').trim().toLowerCase();
                        const manual = String((isProforma ? d.proformaManualNumber : d.invoiceManualNumber) || '').trim().toLowerCase();
                        return serial === typedNumber || manual === typedNumber;
                      });
                      if (duplicate) {
                        showToast(
                          'error',
                          isProforma ? 'Duplicate Proforma Number' : 'Duplicate Invoice Number',
                          `${isProforma ? 'Proforma' : 'Invoice'} number "${manualNumber.trim()}" already exists. Please enter a different number.`
                        );
                        return;
                      }
                    }

                    if (isProforma) {
                      try {
                        setIsSubmitting(true);
                        if (invoiceToEdit) {
                          const updatePayload: UpdateProformaRequest = {
                            bankAccountId: selectedBankApiId,
                            proformaManualNumber: manualNumber.trim() || undefined,
                            createdDate: createdDate || undefined,
                            invoiceDate: invoiceDate || new Date().toISOString().split('T')[0],
                            dueDate: dueDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                            discountTotal: totalDiscount,
                            billingAddress: selectedCustomer.address || selectedCustomer.location || undefined,
                            gstin: (selectedCustomer as any).gstin || undefined,
                            pan: (selectedCustomer as any).pan || undefined,
                            notes: invoiceDescription || undefined,
                            items: items.map((it, idx) => ({
                              itemId: it.id || `SKU-${idx + 1}`,
                              title: it.name.trim(),
                              itemDescription: it.description?.trim() || undefined,
                              hsnCode: it.hsnCode || '998314',
                              quantity: Number(it.qty) || 1,
                              unitPrice: Number(it.unitPrice) || 0,
                              gstPercent: Number(it.taxPercent) || 18,
                            })),
                          };
                          const res = await proformaInvoiceApi.updateProformaInvoice(invoiceToEdit.id, updatePayload);
                          saveDiscountPrefs('proforma', invoiceToEdit.id, items);
                          showToast('success', 'Proforma Invoice Updated', `Proforma invoice #${res.data?.proformaNumber || ''} updated successfully!`);
                          navigate('/proforma/invoices');
                        } else {
                          const activeUserOrgId = currentUser?.organizationId || getStoredOrganizationId();
                          const activeSubOrgId = localStorage.getItem('active_sub_organization_id');
                          const activeBranchId = localStorage.getItem('active_branch_id_sales') || localStorage.getItem('active_branch_id');

                          const createPayload: CreateProformaRequest = {
                            bankAccountId: selectedBankApiId,
                            proformaManualNumber: manualNumber.trim() || undefined,
                            createdDate: createdDate || undefined,
                            sourceQuoteId: convertedFromQuoteId || undefined,
                            invoiceDate: invoiceDate || new Date().toISOString().split('T')[0],
                            dueDate: dueDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                            customerId: selectedCustomer.id,
                            organizationId: (isSuperAdmin && !isOrgSuperAdmin) ? selectedCustomer.id : (activeUserOrgId || selectedCustomer.id),
                            subOrganizationId: activeSubOrgId || undefined,
                            branchId: activeBranchId || undefined,
                            discountTotal: totalDiscount,
                            billingAddress: selectedCustomer.address || selectedCustomer.location || undefined,
                            gstin: (selectedCustomer as any).gstin || undefined,
                            pan: (selectedCustomer as any).pan || undefined,
                            notes: invoiceDescription || undefined,
                            items: items.map((it, idx) => ({
                              itemId: it.id || `SKU-${idx + 1}`,
                              title: it.name.trim(),
                              itemDescription: it.description?.trim() || undefined,
                              hsnCode: it.hsnCode || '998314',
                              quantity: Number(it.qty) || 1,
                              unitPrice: Number(it.unitPrice) || 0,
                              gstPercent: Number(it.taxPercent) || 18,
                            })),
                          };
                          const res = await proformaInvoiceApi.createProformaInvoice(createPayload);
                          saveDiscountPrefs('proforma', (res.data as any)?.id, items);

                          // If converted from quotation, the server marks it converted (sourceQuoteId); remember it locally too
                          if (convertedFromQuoteId || convertedFromQuoteNumber) {
                            try {
                              const convertedQuotes = JSON.parse(localStorage.getItem('yaa_crm_converted_quotes') || '[]');
                              if (convertedFromQuoteId && !convertedQuotes.includes(convertedFromQuoteId)) {
                                convertedQuotes.push(convertedFromQuoteId);
                              }
                              if (convertedFromQuoteNumber && !convertedQuotes.includes(convertedFromQuoteNumber)) {
                                convertedQuotes.push(convertedFromQuoteNumber);
                              }
                              localStorage.setItem('yaa_crm_converted_quotes', JSON.stringify(convertedQuotes));
                            } catch (e) {
                              console.error('Failed to update converted quotes storage:', e);
                            }

                          }

                          showToast('success', 'Proforma Invoice Created', `Proforma invoice #${res.data?.proformaNumber || ''} created successfully on server!`);
                          navigate('/proforma/invoices');
                        }
                      } catch (err: any) {
                        console.error('Failed to save proforma invoice:', err);
                        // Shows the field-level reasons (e.g. "items.0.title: Required") instead of a bare "Invalid request".
                        const errMsg = getApiErrorMessage(err, 'Failed to save proforma invoice');
                        showToast('error', 'Operation Failed', errMsg);
                      } finally {
                        setIsSubmitting(false);
                      }
                      return;
                    }

                    // Standard sale invoice flow
                    try {
                      setIsSubmitting(true);
                      const activeUserOrgId = currentUser?.organizationId || getStoredOrganizationId();
                      const activeSubOrgId = localStorage.getItem('active_sub_organization_id');
                      const activeBranchId = localStorage.getItem('active_branch_id_sales') || localStorage.getItem('active_branch_id');

                      let validOrgId = (isSuperAdmin && !isOrgSuperAdmin)
                        ? selectedCustomer.id
                        : (activeUserOrgId || selectedCustomer.id);
                      if (isSuperAdmin && !isOrgSuperAdmin) {
                        const matchedOrg = platformOrgs.find(
                          (o) => o.id === selectedCustomer.id || o.name.toLowerCase() === selectedCustomer.company.toLowerCase()
                        );
                        if (matchedOrg) {
                          validOrgId = matchedOrg.id;
                        }
                      }

                      if (invoiceToEdit) {
                        const updatePayload: UpdateInvoiceRequest = {
                          bankAccountId: selectedBankApiId,
                          invoiceManualNumber: manualNumber.trim() || undefined,
                          createdDate: createdDate || undefined,
                          dueDate: dueDate || (invoiceDate ? new Date(new Date(invoiceDate).getTime() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] : undefined),
                          notes: invoiceDescription || undefined,
                          discountTotal: totalDiscount,
                          billingAddress: selectedCustomer.address || selectedCustomer.location || undefined,
                          items: items.map((it, idx) => ({
                            itemId: it.id || `SKU-${idx + 1}`,
                            title: it.name.trim(),
                            itemDescription: it.description?.trim() || undefined,
                            hsnCode: it.hsnCode || '998314',
                            quantity: Number(it.qty) || 1,
                            unitPrice: Number(it.unitPrice) || 0,
                            gstPercent: Number(it.taxPercent) || 18,
                          })),
                        };
                        const res = await invoiceApi.updateInvoice(invoiceToEdit.id, updatePayload);
                        saveDiscountPrefs('invoice', invoiceToEdit.id, items);
                        showToast('success', 'Invoice Updated', `Invoice #${res.data?.invoiceNumber || ''} updated successfully!`);
                        navigate('/sales/invoices');
                      } else {
                        const createPayload: CreateInvoiceRequest = {
                          bankAccountId: selectedBankApiId,
                          invoiceManualNumber: manualNumber.trim() || undefined,
                          createdDate: createdDate || undefined,
                          sourceProformaId: convertedFromProformaId || undefined,
                          invoiceDate: invoiceDate || new Date().toISOString().split('T')[0],
                          dueDate: dueDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                          customerId: selectedCustomer.id,
                          organizationId: validOrgId,
                          subOrganizationId: activeSubOrgId || undefined,
                          branchId: activeBranchId || undefined,
                          status: 'Sent',
                          discountTotal: totalDiscount,
                          billingAddress: selectedCustomer.address || selectedCustomer.location || undefined,
                          gstin: (selectedCustomer as any).gstin || undefined,
                          pan: (selectedCustomer as any).pan || undefined,
                          notes: invoiceDescription || undefined,
                          items: items.map((it, idx) => ({
                            itemId: it.id || `SKU-${idx + 1}`,
                            title: it.name.trim(),
                            itemDescription: it.description?.trim() || undefined,
                            hsnCode: it.hsnCode || '998314',
                            quantity: Number(it.qty) || 1,
                            unitPrice: Number(it.unitPrice) || 0,
                            gstPercent: Number(it.taxPercent) || 18,
                          })),
                        };
                        const res = await invoiceApi.createInvoice(createPayload);
                        saveDiscountPrefs('invoice', (res.data as any)?.id, items);

                        // If converted from proforma, the server marks it Converted (sourceProformaId); remember it locally too
                        if (convertedFromProformaId || convertedFromProformaNumber) {
                          try {
                            const convertedProformas = JSON.parse(localStorage.getItem('yaa_crm_converted_proformas') || '[]');
                            if (convertedFromProformaId && !convertedProformas.includes(convertedFromProformaId)) {
                              convertedProformas.push(convertedFromProformaId);
                            }
                            if (convertedFromProformaNumber && !convertedProformas.includes(convertedFromProformaNumber)) {
                              convertedProformas.push(convertedFromProformaNumber);
                            }
                            localStorage.setItem('yaa_crm_converted_proformas', JSON.stringify(convertedProformas));
                          } catch (e) {
                            console.error('Failed to update converted proformas storage:', e);
                          }

                        }

                        showToast('success', 'Invoice Created', `Invoice #${res.data?.invoiceNumber || ''} created successfully on server!`);
                        navigate('/sales/invoices');
                      }
                    } catch (err: any) {
                      console.error('Failed to save invoice:', err);
                      const errMsg = getApiErrorMessage(err, 'Failed to save invoice');
                      showToast('error', 'Operation Failed', errMsg);
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  className="w-full h-12 bg-primary hover:bg-primary text-white text-sm font-bold rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {isSubmitting
                      ? isProforma ? 'Saving Proforma Invoice...' : 'Saving Invoice...'
                      : invoiceToEdit
                        ? (isProforma ? 'Update & Save Proforma Invoice' : 'Update & Save Invoice')
                        : (isProforma ? 'Generate & Save Proforma Invoice' : 'Generate & Save Invoice')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: ASK TO ADD / EDIT PRODUCT DESCRIPTION */}
      {/* ========================================================================= */}
      {descriptionModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-overlay backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-100 shadow-2xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-orange-50 text-primary-text flex items-center justify-center border border-orange-100">
                  <FileText className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Add Product Description</h3>
              </div>
              <button
                type="button"
                onClick={() => setDescriptionModalItem(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Add custom specifications, license scope, or service terms for{' '}
              <span className="font-bold text-slate-800">{descriptionModalItem.name}</span>:
            </p>

            <textarea
              rows={4}
              value={tempDescription}
              onChange={(e) => setTempDescription(e.target.value)}
              placeholder="Enter line item description or scope of service..."
              className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none resize-none transition-all"
              autoFocus
            />

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDescriptionModalItem(null)}
                className="w-full sm:w-auto h-11 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl cursor-pointer transition-colors flex items-center justify-center"
              >
                Skip
              </button>
              <button
                type="button"
                onClick={handleSaveDescription}
                className="w-full sm:w-auto h-11 px-6 bg-primary hover:bg-primary text-white text-sm font-bold rounded-xl shadow-md hover:shadow-lg cursor-pointer transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                Save Description
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EXISTING SALE INVOICES LIST */}
      {/* ========================================================================= */}
      {isExistingInvoiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-overlay backdrop-blur-xs">
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-100 shadow-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-4 sm:px-7 py-4 sm:py-5 bg-white border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Receipt className="w-5 h-5 text-primary-text" />
                <h3 className="text-base font-bold text-slate-900">Select Existing Sale Invoice</h3>
              </div>
              <button
                onClick={() => setIsExistingInvoiceModalOpen(false)}
                className="w-8 h-8 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-7 space-y-4 overflow-y-auto flex-1">
              <p className="text-xs sm:text-sm text-slate-400">
                Choose an existing invoice to view or load its billing parties, customer details, and invoice metadata.
              </p>

              <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden max-h-80 overflow-y-auto">
                {isLoadingExistingInvoices ? (
                  <div className="py-12 text-center text-slate-400">
                    <Loader2 className="w-7 h-7 mx-auto mb-2 animate-spin text-primary-text" />
                    <p className="text-xs font-semibold text-slate-600">Loading existing invoices...</p>
                  </div>
                ) : existingInvoices.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <p className="text-xs font-semibold text-slate-600">No saved invoices found</p>
                  </div>
                ) : (
                  existingInvoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="p-3.5 sm:p-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-primary-text">{inv.invoiceNumber}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${inv.status === 'Paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : inv.status === 'Partially Paid'
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-amber-50 text-amber-700'
                              }`}
                          >
                            {inv.status}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 font-semibold mt-1">{inv.customerName}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {inv.invoiceDate ? inv.invoiceDate.split('T')[0] : ''} - {inv.items?.length || 0} line items
                        </p>
                      </div>

                      <div className="text-right flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                        <span className="font-black text-base text-slate-900">₹{inv.grandTotal?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        <button
                          type="button"
                          onClick={() => handleSelectExistingInvoice(inv)}
                          className="h-9 px-4 bg-primary hover:bg-primary text-white text-xs font-bold rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer"
                        >
                          Load Sale
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="px-4 sm:px-7 py-3.5 sm:py-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                onClick={() => setIsExistingInvoiceModalOpen(false)}
                className="h-11 px-6 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-sm font-bold rounded-xl cursor-pointer flex items-center justify-center"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ADD NEW BANK ACCOUNT */}
      {/* ========================================================================= */}
      {isAddBankModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-overlay backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl max-w-6xl w-full max-h-[92dvh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div
              className="px-4 sm:px-6 py-3.5 sm:py-4.5 flex items-center justify-between text-white shrink-0 z-10 shadow-md"
              style={{ background: 'var(--primary)' }}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={closeAddBankModal}
                  className="p-1.5 -ml-1 rounded-xl transition-all cursor-pointer flex items-center justify-center text-white hover:bg-white/20 active:scale-95"
                  title="Go back"
                >
                  <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
                </button>
                <div>
                  <h3 className="text-base font-bold text-white">Add New Bank Account</h3>
                  <p className="text-xs text-white/90 font-medium">Add payment settlement bank details for invoices</p>
                </div>
              </div>
            </div>

            <form noValidate onSubmit={handleSaveNewBank} className="p-4 sm:p-8 space-y-5 sm:space-y-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[13px] font-medium text-slate-600 mb-1.5">
                    Bank Name <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    required
                    placeholder="e.g. Axis Bank Ltd"
                    value={newBank.bankName || ''}
                    onChange={(e) => updateNewBankField('bankName', e.target.value, (v) => sanitizeAlphaSpaceInput(v).slice(0, 50))}
                    className={`w-full h-11 px-3.5 bg-white border rounded-xl text-sm font-medium text-slate-800 outline-none transition-all shadow-2xs ${
                      bankErrors.bankName
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                        : 'border-line focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
                    }`}
                  />
                  <FormError message={bankErrors.bankName} />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-slate-600 mb-1.5">
                    Account Holder Name <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    required
                    placeholder="e.g. Yaa Creations"
                    value={newBank.accountName || ''}
                    onChange={(e) => updateNewBankField('accountName', e.target.value, (v) => sanitizeAlphaSpaceInput(v).slice(0, 150))}
                    className={`w-full h-11 px-3.5 bg-white border rounded-xl text-sm font-medium text-slate-800 outline-none transition-all shadow-2xs ${
                      bankErrors.accountName
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                        : 'border-line focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
                    }`}
                  />
                  <FormError message={bankErrors.accountName} />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-slate-600 mb-1.5">
                    Account Number <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={50}
                    required
                    placeholder="918020012345678"
                    value={newBank.accountNumber || ''}
                    onChange={(e) =>
                      updateNewBankField('accountNumber', e.target.value, (v) => sanitizeDigitsOnlyInput(v).slice(0, 50))
                    }
                    className={`w-full h-11 px-3.5 bg-white border rounded-xl text-sm font-medium text-slate-800 outline-none transition-all shadow-2xs ${
                      bankErrors.accountNumber
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                        : 'border-line focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
                    }`}
                  />
                  <FormError message={bankErrors.accountNumber} />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-slate-600 mb-1.5">
                    IFSC / SWIFT <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    required
                    placeholder="UTIB0000123"
                    value={newBank.ifscCode || ''}
                    onChange={(e) =>
                      updateNewBankField('ifscCode', e.target.value, (v) => sanitizeAlphanumericUpperInput(v).slice(0, 11))
                    }
                    className={`w-full h-11 px-3.5 bg-white border rounded-xl text-sm font-medium text-slate-800 outline-none transition-all shadow-2xs uppercase ${
                      bankErrors.ifscCode
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                        : 'border-line focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
                    }`}
                  />
                  <FormError message={bankErrors.ifscCode} />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-slate-600 mb-1.5">
                    Account Type
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    placeholder="e.g. Current or Savings"
                    value={newBank.accountType || ''}
                    onChange={(e) => updateNewBankField('accountType', e.target.value, (v) => sanitizeAlphaSpaceInput(v).slice(0, 50))}
                    className={`w-full h-11 px-3.5 bg-white border rounded-xl text-sm font-medium text-slate-800 outline-none transition-all shadow-2xs ${
                      bankErrors.accountType
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                        : 'border-line focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
                    }`}
                  />
                  <FormError message={bankErrors.accountType} />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-slate-600 mb-1.5">
                    Branch Name
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    placeholder="e.g. Indiranagar Bangalore"
                    value={newBank.branchName || ''}
                    onChange={(e) => updateNewBankField('branchName', e.target.value, (v) => sanitizeAlphaSpaceInput(v).slice(0, 50))}
                    className={`w-full h-11 px-3.5 bg-white border rounded-xl text-sm font-medium text-slate-800 outline-none transition-all shadow-2xs ${
                      bankErrors.branchName
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                        : 'border-line focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
                    }`}
                  />
                  <FormError message={bankErrors.branchName} />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-slate-600 mb-1.5">
                    UPI ID (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    placeholder="e.g. company@axis"
                    value={newBank.upiId || ''}
                    onChange={(e) => updateNewBankField('upiId', e.target.value, (v) => sanitizeUpiIdInput(v).slice(0, 50))}
                    className={`w-full h-11 px-3.5 bg-white border rounded-xl text-sm font-medium text-slate-800 outline-none transition-all shadow-2xs ${
                      bankErrors.upiId
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                        : 'border-line focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
                    }`}
                  />
                  <FormError message={bankErrors.upiId} />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-5 sm:pt-6 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeAddBankModal}
                  className="w-full sm:w-auto h-10 px-4.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300 rounded-xl text-sm font-bold shadow-2xs transition-all duration-200 cursor-pointer select-none active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <X className="w-4 h-4 text-slate-500 stroke-[2.2]" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={isSavingBank}
                  className="w-full sm:w-auto h-10 px-5.5 bg-primary hover:bg-primary text-white text-sm font-bold rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Check className="w-4 h-4 text-white stroke-[2.5]" />
                  <span>{isSavingBank ? 'Saving...' : 'Save Bank Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: VIEW BANK ACCOUNT DETAILS */}
      {/* ========================================================================= */}
      {viewingBank && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-overlay backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col">
            <div
              className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between text-white shrink-0 shadow-md"
              style={{ background: 'var(--primary)' }}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewingBank(null)}
                  className="p-1.5 -ml-1 rounded-xl transition-all cursor-pointer flex items-center justify-center text-white hover:bg-white/20 active:scale-95"
                  title="Go back"
                >
                  <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
                </button>
                <div>
                  <h3 className="text-base font-bold text-white">{viewingBank.bankName}</h3>
                  <p className="text-xs text-white/90 font-medium">Bank Account Information</p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-3.5 text-xs sm:text-[13px]">
              <div className="grid grid-cols-[140px_1fr] gap-2 items-center py-1.5 border-b border-slate-100">
                <span className="font-bold text-slate-500">Bank Name</span>
                <span className="text-slate-900 font-semibold">{viewingBank.bankName}</span>
              </div>
              <div className="grid grid-cols-[140px_1fr] gap-2 items-center py-1.5 border-b border-slate-100">
                <span className="font-bold text-slate-500">Account Holder</span>
                <span className="text-slate-900 font-semibold">{viewingBank.accountName || '-'}</span>
              </div>
              <div className="grid grid-cols-[140px_1fr] gap-2 items-center py-1.5 border-b border-slate-100">
                <span className="font-bold text-slate-500">Account Number</span>
                <span className="text-slate-900 font-bold tracking-wider">{viewingBank.accountNumber}</span>
              </div>
              <div className="grid grid-cols-[140px_1fr] gap-2 items-center py-1.5 border-b border-slate-100">
                <span className="font-bold text-slate-500">IFSC / SWIFT</span>
                <span className="text-slate-900 font-semibold">{viewingBank.ifscCode || '-'}</span>
              </div>
              <div className="grid grid-cols-[140px_1fr] gap-2 items-center py-1.5 border-b border-slate-100">
                <span className="font-bold text-slate-500">Branch Name</span>
                <span className="text-slate-900 font-semibold">{viewingBank.branchName || '-'}</span>
              </div>
              {viewingBank.upiId && (
                <div className="grid grid-cols-[140px_1fr] gap-2 items-center py-1.5 border-b border-slate-100">
                  <span className="font-bold text-slate-500">UPI ID</span>
                  <span className="text-slate-900 font-semibold">{viewingBank.upiId}</span>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingBank(null)}
                className="h-10 px-5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ADD NEW CUSTOMER RECORD */}
      {/* ========================================================================= */}
      <CustomerFormModal
        isOpen={isAddClientModalOpen}
        onClose={() => {
          setIsAddClientModalOpen(false);
          setClientsReload((n) => n + 1);
        }}
      />

      {/* ========================================================================= */}
      {/* MODAL: ADD NEW PROJECT TO CLIENT */}
      {/* ========================================================================= */}
      {isAddClientProjectModalOpen && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-overlay backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-100 shadow-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-50 text-primary-text flex items-center justify-center border border-orange-100">
                  <FolderPlus className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Add Project to {selectedCustomer.company}
                  </h3>
                  <p className="text-xs text-slate-400">Associate a new project or service with this client</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddClientProjectModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form noValidate onSubmit={handleSaveClientProject} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1.5">Project / Service Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Custom Mobile App Development, Retainer, etc."
                  value={newClientProject.name || ''}
                  onChange={(e) => setNewClientProject({ ...newClientProject, name: e.target.value })}
                  className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary text-xs font-semibold text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1.5">HSN / SAC Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="998313"
                    value={newClientProject.hsn || ''}
                    onChange={(e) => setNewClientProject({ ...newClientProject, hsn: sanitizeHsnCodeInput(e.target.value) })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary text-xs font-semibold text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1.5">Unit Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    placeholder="999"
                    value={newClientProject.price || ''}
                    onChange={(e) => setNewClientProject({ ...newClientProject, price: parseFloat(e.target.value) || 0 })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary text-xs font-bold text-slate-900 text-right"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1.5">GST (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newClientProject.taxPercent ?? 18}
                    onChange={(e) => setNewClientProject({ ...newClientProject, taxPercent: parseFloat(e.target.value) || 0 })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary text-xs font-semibold text-slate-900 text-center"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1.5">Default Description (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Scope of deliverables, milestone details, or deliverables specification..."
                  value={newClientProject.description || ''}
                  onChange={(e) => setNewClientProject({ ...newClientProject, description: e.target.value })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary text-xs text-slate-800 resize-none"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddClientProjectModalOpen(false)}
                  className="w-full sm:w-auto h-11 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer text-sm flex items-center justify-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto h-11 px-6 bg-primary hover:bg-primary text-white font-bold rounded-xl cursor-pointer shadow-md hover:shadow-lg text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>Save & Select Project</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
