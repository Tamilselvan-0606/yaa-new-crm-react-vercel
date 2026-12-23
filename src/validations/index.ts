import { z } from "zod";
import {
  isValidIndianPhone,
  INDIAN_PHONE_ERROR_MESSAGE,
  isValidPaymentReference,
  PAYMENT_REFERENCE_ERROR_MESSAGE,
  isValidUpiId,
  isValidIfscOrSwift,
} from "../utils/validation";

// ==========================================
// 1. AUTHENTICATION SCHEMAS
// ==========================================
export const LoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required")
    .email("Please enter a valid email address"),
  password: z
    .string()
    .min(1, "Password is required")
    .min(4, "Password must be at least 4 characters"),
  rememberMe: z.boolean().optional(),
});
export type LoginFormData = z.infer<typeof LoginSchema>;

export const ForgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required")
    .email("Please enter a valid email address"),
});
export type ForgotPasswordFormData = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z
  .object({
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string().min(6, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
export type ResetPasswordFormData = z.infer<typeof ResetPasswordSchema>;

// ==========================================
// 2. ORGANIZATION & BRANCH SCHEMAS
// ==========================================
export const OrganizationSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required"),
  code: z.string().trim().optional(),
  legalName: z.string().trim().optional(),
  organizationType: z.string().optional(),
  industry: z.string().trim().optional(),
  location: z.string().trim().optional(),
  subscriptionPlan: z.string().trim().optional(),
  contactPerson: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .or(z.literal(""))
    .optional(),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || isValidIndianPhone(val),
      INDIAN_PHONE_ERROR_MESSAGE,
    ),
  whatsapp: z.string().trim().optional(),
  logo: z.string().optional(),
  gstNumber: z.string().trim().optional(),
  panNumber: z.string().trim().optional(),
  registrationType: z.string().optional(),
  status: z.enum(["Active", "Inactive", "Suspend", "Pending"]).optional(),
  address: z.string().trim().optional(),
  password: z.string().optional(),
  subOrganizationSupport: z.boolean().optional(),
});
export type OrganizationFormData = z.infer<typeof OrganizationSchema>;

export const BranchSchema = z.object({
  productId: z.string().optional(),
  name: z.string().trim().min(2, "Branch name is required"),
  code: z.string().trim().optional(),
  contactPerson: z.string().trim().optional(),
  mobileNumber: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || isValidIndianPhone(val),
      INDIAN_PHONE_ERROR_MESSAGE,
    ),
  whatsapp: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .email("Invalid email format")
    .or(z.literal(""))
    .optional(),
  location: z.string().trim().optional(),
  status: z.enum(["Active", "Inactive", "Suspended"]).optional(),
});
export type BranchFormData = z.infer<typeof BranchSchema>;

// ==========================================
// 3. EMPLOYEE & USER SCHEMAS
// ==========================================
export const EmployeeSchema = z.object({
  name: z.string().trim().min(2, "Full name is required"),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required")
    .email("Valid email is required"),
  role: z.string().min(1, "Role is required"),
  title: z.string().trim().min(1, "Job title is required"),
  department: z.string().trim().optional(),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || isValidIndianPhone(val),
      INDIAN_PHONE_ERROR_MESSAGE,
    ),
  status: z.enum(["Active", "Inactive"]).optional(),
  avatar: z.string().optional(),
});
export type EmployeeFormData = z.infer<typeof EmployeeSchema>;

// ==========================================
// 4. ERP LEADS & WORK MANAGEMENT SCHEMAS
// ==========================================
export const LeadSchema = z.object({
  leadId: z.string().optional(),
  leadDate: z.string().optional(),
  name: z.string().trim().min(2, "Contact Person Name is required"),
  company: z.string().trim().min(2, "Lead / Business Name is required"),
  designation: z.string().trim().optional(),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .refine((val) => isValidIndianPhone(val), INDIAN_PHONE_ERROR_MESSAGE),
  whatsapp: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || isValidIndianPhone(val),
      "Enter a valid 10-digit Indian WhatsApp number",
    ),
  email: z
    .string()
    .trim()
    .email("Invalid email format")
    .or(z.literal(""))
    .optional(),
  alternatePhone: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || isValidIndianPhone(val),
      "Enter a valid 10-digit Indian alternate phone number",
    ),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  pincode: z.string().trim().optional(),
  location: z.string().trim().optional(),
  leadSource: z.string().trim().optional(),
  interestedProducts: z.array(z.string()).optional(),
  interestedProductOrService: z.string().trim().optional(),
  assignedStaffId: z.string().optional(),
  status: z.enum([
    "Open",
    "Qualified",
    "Inactive",
    "Converted to Client",
    "New",
    "Contacted",
    "Follow-up",
    "Interested",
    "Onboarding",
    "Converted",
    "Not Interested",
    "Lost",
  ]),
  priority: z.enum(["High", "Medium", "Low"]),
  interest: z.enum(["High", "Medium", "Low"]),
  tags: z.string().trim().optional(),
  requirements: z.string().trim().optional(),
  expectedBudget: z.union([z.number(), z.string()]).optional(),
  expectedOnboardingDate: z.string().optional(),
  isContacted: z.boolean().optional(),
  contactDate: z.string().optional(),
  contactMethod: z
    .enum(["Call", "WhatsApp", "Email", "Meeting", "Other"])
    .optional(),
  contactedBy: z.string().trim().optional(),
  feedback: z.string().trim().optional(),
  nextAction: z.string().trim().optional(),
  nextFollowUpDate: z.string().optional(),
  notes: z.string().trim().optional(),
});
export type LeadFormData = z.infer<typeof LeadSchema>;

export const LeadFeedbackSchema = z.object({
  leadFeedback: z.string().trim().min(1, "Conversation feedback is required"),
  newStatus: z.string().optional(),
  nextDate: z.string().optional(),
  nextAction: z.string().trim().optional(),
  callNotes: z.string().trim().optional(),
});
export type LeadFeedbackFormData = z.infer<typeof LeadFeedbackSchema>;

export const TaskSchema = z.object({
  title: z.string().trim().min(3, "Task title must be at least 3 characters"),
  description: z.string().trim().optional(),
  targetType: z.enum([
    "Product",
    "Digital Marketing",
    "Marketing Client",
    "General",
  ]),
  targetId: z.string().optional(),
  targetName: z.string().trim().min(1, "Target Name is required"),
  clientId: z.string().optional(),
  clientName: z.string().trim().optional(),
  assignedStaffId: z.string().min(1, "Please assign a staff member"),
  dueDate: z.string().min(1, "Due date is required"),
  priority: z.enum(["Urgent", "High", "Medium", "Low"]),
  status: z.enum(["Pending", "In Progress", "Completed"]),
  notes: z.string().trim().optional(),
});
export type TaskFormData = z.infer<typeof TaskSchema>;

export const ContentSchema = z.object({
  title: z.string().trim().min(3, "Content title is required"),
  clientId: z.string().optional(),
  clientName: z.string().trim().min(1, "Client / Brand name is required"),
  contentType: z.enum(["Post", "Reel", "Video", "Story", "Carousel"]),
  platform: z.enum([
    "Instagram",
    "LinkedIn",
    "Facebook",
    "YouTube",
    "Twitter/X",
    "TikTok",
    "Website",
  ]),
  caption: z.string().trim().optional(),
  hashtags: z.array(z.string()).optional(),
  assignedStaffId: z.string().min(1, "Assignee is required"),
  dueDate: z.string().optional(),
  scheduledDate: z.string().optional(),
  status: z.enum([
    "Idea",
    "Designing",
    "Editing",
    "Review",
    "Client Approval",
    "Scheduled",
    "Published",
  ]),
  mediaUrl: z.string().optional(),
  mediaType: z.enum(["image", "video"]).optional(),
  notes: z.string().trim().optional(),
});
export type ContentFormData = z.infer<typeof ContentSchema>;

// ==========================================
// 5. CUSTOMER & PARTY SCHEMAS
// ==========================================
export const CustomerSchema = z.object({
  clientId: z.string().trim().optional(),
  clientName: z.string().trim().min(2, "Client / Party Name is required"),
  businessName: z.string().trim().min(2, "Business / Company Name is required"),
  contactPerson: z.string().trim().min(2, "Contact Person Name is required"),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .refine((val) => isValidIndianPhone(val), INDIAN_PHONE_ERROR_MESSAGE),
  whatsapp: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || isValidIndianPhone(val),
      "Enter a valid 10-digit Indian WhatsApp number",
    ),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .or(z.literal(""))
    .optional(),
  alternatePhone: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || isValidIndianPhone(val),
      "Enter a valid 10-digit Indian alternate phone number",
    ),
  address: z.string().trim().min(2, "Address is required"),
  city: z.string().trim().min(2, "City is required"),
  state: z.string().trim().min(2, "State is required"),
  pincode: z.string().trim().min(3, "Pincode is required"),
  customerType: z
    .enum(["Retail", "Wholesale", "Corporate", "Business", "Individual"])
    .optional(),
  creditLimit: z.number().nonnegative("Credit limit cannot be negative").optional(),
  openingBalance: z.number().nonnegative("Opening balance cannot be negative").optional(),
  paymentTerms: z.string().optional(),
  gstin: z.string().trim().optional(),
  salesRepresentativeId: z.string().optional(),
});
export type CustomerFormData = z.infer<typeof CustomerSchema>;

export const QuickCustomerSchema = z.object({
  name: z.string().trim().min(2, "Customer / Party name is required"),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || isValidIndianPhone(val),
      INDIAN_PHONE_ERROR_MESSAGE,
    ),
  company: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .or(z.literal(""))
    .optional(),
});
export type QuickCustomerFormData = z.infer<typeof QuickCustomerSchema>;

// ==========================================
// 6. PRODUCT & INVENTORY SCHEMAS
// ==========================================
export const CategorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required"),
  description: z.string().trim().optional(),
  code: z.string().trim().optional(),
});
export type CategoryFormData = z.infer<typeof CategorySchema>;

export const SubcategorySchema = z.object({
  name: z.string().trim().min(2, "Subcategory name is required"),
  categoryId: z.string().min(1, "Parent category is required"),
  description: z.string().trim().optional(),
});
export type SubcategoryFormData = z.infer<typeof SubcategorySchema>;

export const ProductSchema = z.object({
  name: z.string().trim().min(2, "Product name is required"),
  sku: z.string().trim().min(1, "SKU / Item code is required"),
  category: z.string().trim().min(1, "Category is required"),
  subcategory: z.string().trim().optional(),
  unit: z.string().trim().optional(),
  purchasePrice: z.number().nonnegative("Purchase price cannot be negative"),
  salesPrice: z.number().nonnegative("Sales price cannot be negative"),
  mrp: z.number().nonnegative("MRP cannot be negative").optional(),
  taxPercent: z.number().min(0, "Tax cannot be negative").max(100, "Tax cannot exceed 100%").optional(),
  hsnCode: z.string().trim().regex(/^\d*$/, "HSN / SAC code must contain digits only.").optional(),
  minStockLevel: z.number().nonnegative("Minimum stock level cannot be negative").optional(),
  openingStock: z.number().nonnegative("Opening stock cannot be negative").optional(),
  description: z.string().trim().optional(),
});
export type ProductFormData = z.infer<typeof ProductSchema>;

export const PlatformProductSchema = z.object({
  name: z.string().trim().min(2, "Product name is required"),
  code: z.string().trim().optional(),
  contactPerson: z.string().trim().optional(),
  mobileNumber: z.string().trim().optional(),
  supportWhatsapp: z.string().trim().optional(),
  supportEmail: z
    .string()
    .trim()
    .email("Invalid email address")
    .or(z.literal(""))
    .optional(),
  gstNumber: z.string().trim().optional(),
  panNumber: z.string().trim().optional(),
  hqCity: z.string().trim().optional(),
  address: z.string().trim().optional(),
  status: z.enum(["Active", "Inactive", "Suspended"]).optional(),
  tagline: z.string().optional(),
  description: z.string().optional(),
  websiteUrl: z.string().optional(),
  applicationUrl: z.string().optional(),
  supportPhone: z.string().optional(),
  badge: z.string().optional(),
  color: z.string().optional(),
});
export type PlatformProductFormData = z.infer<typeof PlatformProductSchema>;

export const StockAdjustSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  adjustmentType: z.enum(["Add", "Reduce", "Set"]),
  quantity: z.number().positive("Quantity must be greater than 0"),
  reason: z.string().trim().min(2, "Reason for adjustment is required"),
  notes: z.string().trim().optional(),
});
export type StockAdjustFormData = z.infer<typeof StockAdjustSchema>;

// ==========================================
// 7. SUPPLIER & PURCHASE SCHEMAS
// ==========================================
export const SupplierSchema = z.object({
  supplierCode: z.string().optional(),
  name: z.string().trim().min(2, "Supplier / Company name is required"),
  contactPerson: z.string().trim().optional(),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .refine((val) => isValidIndianPhone(val), INDIAN_PHONE_ERROR_MESSAGE),
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Invalid email address"),
  address: z.string().trim().min(1, "Address is required"),
  city: z.string().trim().min(1, "City is required"),
  state: z.string().trim().min(1, "State is required"),
  country: z.string().trim().optional(),
  pincode: z
    .string()
    .trim()
    .min(1, "Pincode is required")
    .regex(/^\d{6}$/, "Pincode must be exactly 6 digits"),
  whatsappNumber: z
    .string()
    .trim()
    .min(1, "WhatsApp number is required")
    .refine((val) => isValidIndianPhone(val), INDIAN_PHONE_ERROR_MESSAGE),
  gstNumber: z.string().trim(),
  panNumber: z.string().trim(),
  paymentTerms: z.string().trim().optional(),
  creditLimit: z
    .union([
      z.number().nonnegative("Credit limit cannot be negative"),
      z.string().refine((v) => !v || (!isNaN(Number(v)) && Number(v) >= 0), "Credit limit cannot be negative"),
    ])
    .optional(),
  bankName: z
    .string()
    .trim()
    .refine(
      (v) => !v || v.length <= 50,
      "Bank name must not exceed 50 characters.",
    )
    .refine(
      (v) => !v || /^[a-zA-Z ]+$/.test(v),
      "Bank name must contain letters and spaces only.",
    )
    .optional(),
  accountNumber: z
    .string()
    .trim()
    .refine(
      (v) => !v || /^\d{9,50}$/.test(v),
      "Account number must be 9 to 50 digits.",
    )
    .optional(),
  ifscCode: z
    .string()
    .trim()
    .refine(
      (v) => !v || isValidIfscOrSwift(v),
      "Enter a valid IFSC (e.g. HDFC0000123) or SWIFT code.",
    )
    .optional(),
  branchName: z.string().trim().optional(),
  status: z.enum(["Active", "Inactive", "Blocked"]).optional(),
  notes: z.string().trim().optional(),
});
export type SupplierFormData = z.infer<typeof SupplierSchema>;

export const ExpenseSchema = z.object({
  expenseNo: z.string().optional(),
  expenseDate: z.string().min(1, "Expense date is required"),
  category: z.string().trim().min(1, "Expense category is required"),
  categoryId: z.string().optional(),
  supplierId: z.string().optional(),
  branchId: z.string().optional().nullable(),
  title: z.string().trim().min(2, "Expense title/description is required"),
  payee: z.string().trim().optional(),
  amount: z.union([
    z.number().positive("Amount must be greater than 0"),
    z
      .string()
      .trim()
      .min(1, "Amount is required")
      .refine((v) => !isNaN(Number(v)) && Number(v) > 0, "Amount must be greater than 0"),
  ]),
  taxPercent: z
    .union([
      z.number().min(0, "Tax cannot be negative").max(100, "Tax cannot exceed 100%"),
      z
        .string()
        .refine(
          (v) => !v || (!isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100),
          "Tax percentage must be between 0 and 100"
        ),
    ])
    .optional(),
  paymentMode: z.string().min(1, "Payment mode is required"),
  referenceNo: z
    .string()
    .trim()
    .refine(isValidPaymentReference, PAYMENT_REFERENCE_ERROR_MESSAGE)
    .optional(),
  receiptImage: z.string().optional(),
  notes: z.string().trim().optional(),
  status: z.enum(["Paid", "Pending", "Approved"]).optional(),
});
export type ExpenseFormData = z.infer<typeof ExpenseSchema>;

export const PaymentOutSchema = z.object({
  paymentNo: z.string().optional(),
  paymentOutManualNo: z.string().trim().optional(),
  supplierId: z.string().min(1, "Supplier is required"),
  amount: z.union([
    z.number().positive("Payment amount must be greater than 0"),
    z
      .string()
      .trim()
      .min(1, "Payment amount is required")
      .refine((v) => !isNaN(Number(v)) && Number(v) > 0, "Payment amount must be greater than 0"),
  ]),
  paymentDate: z.string().min(1, "Payment date is required"),
  paymentMode: z.string().min(1, "Payment mode is required"),
  referenceNo: z
    .string()
    .trim()
    .refine(isValidPaymentReference, PAYMENT_REFERENCE_ERROR_MESSAGE)
    .optional(),
  receiptImage: z.string().optional(),
  notes: z.string().trim().optional(),
  purchaseId: z.string().optional(),
});
export type PaymentOutFormData = z.infer<typeof PaymentOutSchema>;

export const PurchaseRequestSchema = z.object({
  requestNo: z.string().trim().optional(), // generated by the server
  requestedBy: z.string().trim().min(2, "Requester name is required"),
  department: z.string().trim().optional(),
  priority: z.enum(["Low", "Medium", "High", "Urgent"]),
  supplierId: z.string().trim().min(1, "Supplier is required"),
  supplierName: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});
export type PurchaseRequestFormData = z.infer<typeof PurchaseRequestSchema>;

export const PurchaseReturnSchema = z.object({
  purchaseId: z.string().optional(),
  purchaseNo: z.string().trim().optional(),
  supplierId: z.string().trim().optional(),
  supplierName: z.string().trim().optional(),
  returnDate: z.string().min(1, "Return date is required"),
  refundStatus: z.string().optional(),
  returnStatus: z.string().optional(),
  reason: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});
export type PurchaseReturnFormData = z.infer<typeof PurchaseReturnSchema>;

// ==========================================
// 8. PAYMENT & VOUCHER SCHEMAS
// ==========================================
export const PaymentSchema = z.object({
  customerId: z.string().min(1, "Client is required"),
  customerName: z.string().trim().min(1, "Client name is required"),
  productOrService: z.string().trim().min(1, "Product or Service is required"),
  plan: z.string().trim().min(1, "Plan tier is required"),
  amount: z.number().positive("Amount must be greater than 0"),
  dueDate: z.string().min(1, "Due date is required"),
  paymentDate: z.string().optional(),
  paymentMethod: z.string().optional(),
  transactionId: z
    .string()
    .trim()
    .refine(isValidPaymentReference, PAYMENT_REFERENCE_ERROR_MESSAGE)
    .optional(),
  status: z.enum(["Pending", "Paid", "Partially Paid", "Overdue"]).optional(),
  notes: z.string().trim().optional(),
});
export type PaymentFormData = z.infer<typeof PaymentSchema>;

export const PaymentInSchema = z.object({
  customerId: z.string().optional(),
  partyName: z.string().trim().min(2, "Party / Customer name is required"),
  customerPhone: z.string().trim().optional(),
  customerCompany: z.string().trim().optional(),
  receiptNo: z.string().trim().min(1, "Receipt number is required"),
  date: z.string().min(1, "Payment date is required"),
  paymentType: z.string().min(1, "Payment mode is required"),
  receivedAmount: z.number().positive("Received amount must be greater than 0"),
  referenceNo: z
    .string()
    .trim()
    .refine(isValidPaymentReference, PAYMENT_REFERENCE_ERROR_MESSAGE)
    .optional(),
  description: z.string().trim().optional(),
  invoiceId: z.string().optional(),
  invoiceNo: z.string().optional(),
  status: z.string().optional(),
});
export type PaymentInFormData = z.infer<typeof PaymentInSchema>;

export const RecordPaymentSchema = z.object({
  amountPaid: z.number().positive("Payment amount must be greater than 0"),
  paymentDate: z.string().min(1, "Payment date is required"),
  paymentMode: z.string().min(1, "Payment mode is required"),
  taxDeductedType: z.enum(["none", "gst", "income_tax", "both"]).optional(),
  gstTdsPercentage: z.union([z.number(), z.string()]).optional(),
  incomeTaxTdsPercentage: z.union([z.number(), z.string()]).optional(),
  bankDeductions: z.number().min(0, "Bank deductions cannot be negative").optional(),
  referenceId: z
    .string()
    .trim()
    .refine(
      (v) => !v || /^\d+$/.test(v),
      "Reference number must contain numbers only.",
    )
    .refine(
      (v) => !v || v.length <= 50,
      "Reference number must not exceed 50 characters.",
    )
    .optional(),
  notes: z.string().trim().optional(),
});
export type RecordPaymentFormData = z.infer<typeof RecordPaymentSchema>;

export const BankAccountSchema = z.object({
  bankName: z
    .string()
    .trim()
    .min(1, "Bank name is required")
    .min(2, "Bank name must be at least 2 characters")
    .max(50, "Bank name must not exceed 50 characters.")
    .regex(
      /^[a-zA-Z ]+$/,
      "Bank name must contain letters and spaces only.",
    ),
  accountName: z
    .string()
    .trim()
    .min(1, "Account holder name is required")
    .min(2, "Account holder name must be at least 2 characters")
    .max(150, "Account holder name must not exceed 150 characters.")
    .regex(
      /^[a-zA-Z ]+$/,
      "Account holder name must contain letters and spaces only.",
    ),
  accountNumber: z
    .string()
    .trim()
    .min(1, "Account number is required")
    .regex(/^\d+$/, "Account number must contain numbers only.")
    .min(9, "Account number must be at least 9 digits.")
    .max(50, "Account number must not exceed 50 characters."),
  ifscCode: z
    .string()
    .trim()
    .min(1, "IFSC / SWIFT code is required")
    .max(50, "IFSC / SWIFT code must not exceed 50 characters.")
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => /^[A-Z0-9]+$/.test(v),
      "IFSC / SWIFT code can only contain letters and numbers.",
    )
    .refine(
      (v) => isValidIfscOrSwift(v),
      "Enter a valid IFSC (e.g. UTIB0000123) or SWIFT code (8 or 11 characters).",
    ),
  accountType: z
    .string()
    .trim()
    .refine(
      (v) => !v || v.length <= 50,
      "Account type must not exceed 50 characters.",
    )
    .refine(
      (v) => !v || /^[a-zA-Z ]+$/.test(v),
      "Account type must contain letters and spaces only.",
    )
    .optional(),
  branchName: z
    .string()
    .trim()
    .refine(
      (v) => !v || v.length <= 50,
      "Branch name must not exceed 50 characters.",
    )
    .refine(
      (v) => !v || /^[a-zA-Z ]+$/.test(v),
      "Branch name must contain letters and spaces only.",
    )
    .refine(
      (v) => !v || v.length >= 2,
      "Branch name must be at least 2 characters.",
    )
    .optional(),
  upiId: z
    .string()
    .trim()
    .refine(
      (v) => !v || v.length <= 50,
      "UPI ID must not exceed 50 characters.",
    )
    .refine(isValidUpiId, "Enter a valid UPI ID (e.g. company@axis).")
    .optional(),
});
export type BankAccountFormData = z.infer<typeof BankAccountSchema>;

// ==========================================
// 9. SALES REPRESENTATIVE & COLLECTIONS
// ==========================================
export const SalesRepresentativeSchema = z.object({
  name: z.string().trim().min(2, "Sales Representative Name is required"),
  mobile: z
    .string()
    .trim()
    .min(10, "Mobile number must contain at least 10 digits"),
  email: z
    .string()
    .trim()
    .email("Valid email is required")
    .or(z.literal(""))
    .optional(),
  designation: z.string().trim().optional(),
  status: z.enum(["Active", "Inactive"]).optional(),
});
export type SalesRepresentativeFormData = z.infer<
  typeof SalesRepresentativeSchema
>;

export const CollectionFollowUpSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  invoiceId: z.string().optional(),
  contactMethod: z.enum(["Phone", "WhatsApp", "Email", "Visit", "Other"]),
  followUpDate: z.string().min(1, "Follow-up date is required"),
  outcome: z.string().min(1, "Outcome is required"),
  notes: z.string().trim().optional(),
  promisedAmount: z.number().nonnegative("Promised amount cannot be negative").optional(),
  promiseDate: z.string().optional(),
  nextFollowUpDate: z.string().optional(),
});
export type CollectionFollowUpFormData = z.infer<
  typeof CollectionFollowUpSchema
>;

// ==========================================
// 10. SUBSCRIPTION & PLAN SCHEMAS
// ==========================================
export const PlanSchema = z.object({
  name: z.string().trim().min(1, "Plan Name is required"),
  price: z
    .number({ message: "Price is required" })
    .min(0, "Price cannot be negative"),
  gstRate: z
    .union([z.number(), z.string()])
    .optional(),
  currency: z.string().optional(),
  billingCycle: z
    .string()
    .trim()
    .min(1, "Billing Cycle is required")
    .refine(
      (val) =>
        ["Monthly", "Quarterly", "Half-Yearly", "Yearly", "Annually", "One-Time", "Custom"].includes(
          val,
        ),
      {
        message: "Billing Cycle is required",
      },
    ),
  planType: z
    .string()
    .trim()
    .optional(),
  status: z
    .string()
    .trim()
    .min(1, "Status is required")
    .refine((val) => ["Active", "Inactive"].includes(val), {
      message: "Status is required",
    }),
  maxBranchLimit: z.union([z.number(), z.string()]).optional(),
  description: z.string().trim().optional(),
  isPopular: z.boolean().optional(),
  features: z.array(z.string()).optional(),
}).refine((plan) => plan.price !== 0 || /trial/i.test(plan.name ?? ""), {
  // Only a trial plan (by its name) can be free.
  path: ["price"],
  message: "Price must be greater than 0",
  when: () => true, // checked together with the other fields, not only after they are all valid
});
export type PlanFormData = z.infer<typeof PlanSchema>;

// ==========================================
// 11. RE-EXPORTS FOR BACKWARD COMPATIBILITY
// ==========================================
export * from "../schemas/index";
