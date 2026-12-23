import React from "react";
import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";
import {
  DocumentPrintOptions,
  formatDocumentDiscountCell,
  formatDocumentTaxCell,
  numberToWordsIndian,
  pdfToday,
  resolveApiDocumentColumnTotals,
} from "../../../utils/printUtils";
import { formatPhoneNumber } from "../../../utils/fieldValidators";
import { displayUnit } from "../../../utils/unitDisplay";

const pdfSafeText = (value?: string | number | null): string =>
  value == null ? "" : String(value).replace(/₹\s*/g, "Rs. ");

const pdfCurrency = (amount: number): string =>
  `Rs. ${(Number(amount) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingBottom: 32,
    paddingHorizontal: 36,
    fontSize: 8.5,
    fontFamily: "Helvetica",
    color: "#494949",
    backgroundColor: "#FFFFFF",
  },
  // Top Header
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 2,
    borderBottomColor: "#153A4C",
    paddingBottom: 12,
    marginBottom: 12,
  },
  // Equal columns (48% | 48%) matching the Billed To / Document Details boxes below.
  companyCol: {
    width: "48%",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  companyLogo: {
    width: 44,
    height: 44,
    objectFit: "contain",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 2,
    backgroundColor: "#FFFFFF",
  },
  companyTextWrap: {
    flex: 1,
  },
  companyName: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: "#153A4C",
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  companySubtitle: {
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#666666",
    marginBottom: 2,
  },
  companyDetails: {
    fontSize: 7.5,
    fontFamily: "Helvetica",
    color: "#494949",
    lineHeight: 1.3,
  },
  docMetaCol: {
    width: "48%",
    alignItems: "flex-end",
  },
  docTitle: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: "#14242D",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 3,
    textAlign: "right",
  },
  docNumber: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#153A4C",
    marginBottom: 4,
    textAlign: "right",
  },
  badge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 4,
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  metaSmallText: {
    fontSize: 7.5,
    color: "#666666",
    marginBottom: 1.5,
    textAlign: "right",
  },

  // Party & Document Meta Grid
  billingGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  billingCol: {
    width: "48%",
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 6,
    padding: 8,
  },
  sectionTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#153A4C",
    borderBottomWidth: 1,
    borderBottomColor: "#DDDDDD",
    paddingBottom: 3,
    marginBottom: 5,
    textTransform: "uppercase",
  },
  partyName: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#14242D",
    marginBottom: 2,
  },
  partyLine: {
    fontSize: 8,
    color: "#494949",
    marginBottom: 1.5,
    lineHeight: 1.25,
  },
  metaItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 1.5,
    borderBottomWidth: 0.5,
    borderBottomColor: "#E9EFF2",
  },
  metaItemLabel: {
    fontSize: 8,
    color: "#666666",
    fontFamily: "Helvetica",
  },
  metaItemValue: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#14242D",
  },

  // Items Table
  tableContainer: {
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 4,
    marginBottom: 10,
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#153A4C",
    alignItems: "center",
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  tableHeaderCell: {
    color: "#FFFFFF",
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
    textTransform: "uppercase",
  },
  tableRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#DDDDDD",
    paddingVertical: 4.5,
    paddingHorizontal: 4,
    alignItems: "center",
    minHeight: 20,
  },
  tableRowEven: {
    backgroundColor: "#FAFAFA",
  },
  tableCell: {
    fontSize: 7.5,
    color: "#494949",
  },
  tableCellBold: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: "#14242D",
  },
  tableCellSub: {
    fontSize: 6.5,
    color: "#666666",
    marginTop: 1,
  },

  // Totals & Details Section
  bottomGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  notesCol: {
    width: "54%",
  },
  notesBox: {
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 6,
    padding: 7,
    marginBottom: 6,
  },
  notesTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#494949",
    textTransform: "uppercase",
    marginBottom: 2,
  },
  notesBody: {
    fontSize: 7.5,
    color: "#666666",
    lineHeight: 1.3,
  },
  inWordsText: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#153A4C",
    marginTop: 3,
  },

  totalsCol: {
    width: "42%",
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 6,
    padding: 8,
    backgroundColor: "#FFFFFF",
  },
  totalsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  totalsLabel: {
    fontSize: 8,
    color: "#666666",
  },
  totalsValue: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#14242D",
  },
  grandTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1.5,
    borderTopColor: "#153A4C",
    paddingTop: 4,
    marginTop: 4,
    marginBottom: 3,
  },
  grandTotalLabel: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#153A4C",
  },
  grandTotalValue: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#153A4C",
  },
  paidRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 1.5,
  },
  paidLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#116A33",
  },
  paidValue: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#116A33",
  },
  balanceLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#8A5100",
  },
  balanceValue: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#8A5100",
  },

  // Signatures
  signaturesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: "#DDDDDD",
  },
  signBox: {
    position: "relative",
    width: 140,
    borderTopWidth: 1,
    borderTopColor: "#494949",
    paddingTop: 4,
    textAlign: "center",
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#494949",
  },

  // Footer
  footer: {
    position: "absolute",
    bottom: 20,
    left: 36,
    right: 36,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 0.5,
    borderTopColor: "#DDDDDD",
    paddingTop: 5,
    fontSize: 7,
    color: "#666666",
  },
});

export const BusinessPDFDocument: React.FC<{
  options: DocumentPrintOptions;
}> = ({ options }) => {
  const {
    docTypeTitle,
    docNo,
    docDate,
    dueDate,
    status = "",
    statusColor = "purple",
    companyName = "",
    companySubtitle = "",
    companyAddress = "",
    companyGstin = "",
    companyPhone = "",
    companyEmail = "",
    companyLogo = "",
    companySignature = "",
    partyTitle = "Billed To",
    partyName,
    partyCompany,
    partyPhone,
    partyEmail,
    partyAddress,
    partyGstin,
    extraMeta = [],
    items = [],
    hideDiscountColumn = false,
    hideTaxColumn = false,
    subtotal,
    discount = 0,
    tax,
    shipping = 0,
    otherCharges = 0,
    roundOff,
    grandTotal,
    paidAmount,
    balance,
    paidAmountLabel = "Amount Paid",
    balanceLabel = "Balance Due",
    amountInWords,
    notes,
    terms,
    primarySignatoryLabel = "Authorized Signatory",
    secondarySignatoryLabel,
  } = options;

  const displayStatus = /^converted$/i.test(String(status || "").trim())
    ? ""
    : status;
  const displayExtraMeta = (extraMeta || []).filter(
    (em) =>
      !/^converted$/i.test(String(em.value || "").trim()) &&
      !/^converted(\s+(ref|invoice|to|status))?$/i.test(
        String(em.label || "").trim(),
      ) &&
      !/^(ref(\.|erence)?(\s*(#|no\.?|id|\/.*))?|(utr|txn)\s*\/\s*ref(\s*no\.?)?)$/i.test(
        String(em.label || "").trim(),
      ),
  );

  const resolvedInWords = amountInWords || numberToWordsIndian(grandTotal);
  const isGstActive = Boolean(
    tax &&
    tax.withGst !== false &&
    ((tax.taxAmount !== undefined && tax.taxAmount > 0) ||
      (tax.cgst !== undefined && tax.cgst > 0) ||
      (tax.sgst !== undefined && tax.sgst > 0) ||
      (tax.igst !== undefined && tax.igst > 0) ||
      items.some(
        (i) =>
          (Number(i.taxPercent) || 0) > 0 || (Number(i.taxAmount) || 0) > 0,
      )),
  );
  const showDiscountColumn =
    !hideDiscountColumn &&
    items.some(
      (i) => i.discountPercent !== undefined || i.discountAmount !== undefined,
    );
  const showTaxColumn =
    !hideTaxColumn &&
    isGstActive &&
    items.some((i) => i.taxPercent !== undefined || i.taxAmount !== undefined);
  const descWidth = `${29 + (showDiscountColumn ? 0 : 15) + (showTaxColumn ? 0 : 15)}%`;
  const colTotals = resolveApiDocumentColumnTotals({
    items,
    isGstActive,
    discount,
    tax,
    grandTotal,
  });

  const getBadgeStyle = () => {
    switch (statusColor) {
      case "emerald":
        return { backgroundColor: "#E1F0E5", color: "#116A33" };
      case "amber":
        return { backgroundColor: "#F7EDD8", color: "#8A5100" };
      case "rose":
        return { backgroundColor: "#F9E3E3", color: "#C0262D" };
      case "blue":
        return { backgroundColor: "#E2E9FA", color: "#1D4ED8" };
      default:
        return { backgroundColor: "#E9EFF2", color: "#153A4C" };
    }
  };

  return (
    <Document title={`${docTypeTitle} - ${docNo}`} author={companyName}>
      <Page size="A4" style={styles.page}>
        {/* 1. Header Banner */}
        <View style={styles.headerRow}>
          <View style={styles.companyCol}>
            {companyLogo ? (
              <Image src={companyLogo} style={styles.companyLogo} />
            ) : null}
            <View style={styles.companyTextWrap}>
              <Text style={styles.companyName}>{companyName}</Text>
              {companySubtitle ? (
                <Text style={styles.companySubtitle}>{companySubtitle}</Text>
              ) : null}
              {companyAddress ? (
                <Text style={styles.companyDetails}>{companyAddress}</Text>
              ) : null}
              {companyGstin || companyPhone ? (
                <Text style={styles.companyDetails}>
                  {[
                    companyGstin ? `GSTIN: ${companyGstin}` : "",
                    companyPhone
                      ? `Phone: ${formatPhoneNumber(companyPhone)}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" | ")}
                </Text>
              ) : null}
              {companyEmail ? (
                <Text style={styles.companyDetails}>Email: {companyEmail}</Text>
              ) : null}
            </View>
          </View>
          <View style={styles.docMetaCol}>
            <Text style={styles.docTitle}>{docTypeTitle}</Text>
            <Text style={styles.docNumber}># {docNo}</Text>
            {displayStatus ? (
              <Text style={[styles.badge, getBadgeStyle()]}>
                {displayStatus}
              </Text>
            ) : null}
            <Text style={styles.metaSmallText}>Date: {docDate}</Text>
            {dueDate ? (
              <Text style={styles.metaSmallText}>Due Date: {dueDate}</Text>
            ) : null}
          </View>
        </View>

        {/* 2. Billing & Party Grid */}
        <View style={styles.billingGrid}>
          <View style={styles.billingCol}>
            <Text style={styles.sectionTitle}>{partyTitle}</Text>
            <Text style={styles.partyName}>{partyName || "N/A"}</Text>
            {partyCompany && partyCompany !== partyName ? (
              <Text style={styles.partyLine}>{partyCompany}</Text>
            ) : null}
            {partyAddress ? (
              <Text style={styles.partyLine}>{partyAddress}</Text>
            ) : null}
            {partyPhone ? (
              <Text style={styles.partyLine}>
                Phone: {formatPhoneNumber(partyPhone)}
              </Text>
            ) : null}
            {partyEmail ? (
              <Text style={styles.partyLine}>Email: {partyEmail}</Text>
            ) : null}
            {partyGstin ? (
              <Text style={styles.partyLine}>GSTIN: {partyGstin}</Text>
            ) : null}
          </View>

          <View style={styles.billingCol}>
            <Text style={styles.sectionTitle}>Document Details</Text>
            <View style={styles.metaItemRow}>
              <Text style={styles.metaItemLabel}>Document No:</Text>
              <Text style={styles.metaItemValue}>{docNo}</Text>
            </View>
            <View style={styles.metaItemRow}>
              <Text style={styles.metaItemLabel}>Issue Date:</Text>
              <Text style={styles.metaItemValue}>{docDate}</Text>
            </View>
            {dueDate ? (
              <View style={styles.metaItemRow}>
                <Text style={styles.metaItemLabel}>Due Date:</Text>
                <Text style={styles.metaItemValue}>{dueDate}</Text>
              </View>
            ) : null}
            {displayExtraMeta.map((em, i) => (
              <View style={styles.metaItemRow} key={i}>
                <Text style={styles.metaItemLabel}>{em.label}:</Text>
                <Text style={styles.metaItemValue}>
                  {pdfSafeText(em.value)}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* 3. Items Table */}
        {items.length > 0 && (
          <View style={styles.tableContainer}>
            <View style={styles.tableHeader}>
              <Text
                style={[
                  styles.tableHeaderCell,
                  { width: "5%", textAlign: "center" },
                ]}
              >
                #
              </Text>
              <Text style={[styles.tableHeaderCell, { width: descWidth }]}>
                Description
              </Text>
              <Text
                style={[
                  styles.tableHeaderCell,
                  { width: "9%", textAlign: "center" },
                ]}
              >
                Qty
              </Text>
              <Text
                style={[
                  styles.tableHeaderCell,
                  { width: "13%", textAlign: "right" },
                ]}
              >
                Rate (Rs.)
              </Text>
              {showDiscountColumn && (
                <Text
                  style={[
                    styles.tableHeaderCell,
                    { width: "15%", textAlign: "right" },
                  ]}
                >
                  Discount (Rs.)
                </Text>
              )}
              {showTaxColumn && (
                <Text
                  style={[
                    styles.tableHeaderCell,
                    { width: "15%", textAlign: "right" },
                  ]}
                >
                  GST (Rs.)
                </Text>
              )}
              <Text
                style={[
                  styles.tableHeaderCell,
                  { width: "14%", textAlign: "right" },
                ]}
              >
                Total (Rs.)
              </Text>
            </View>
            {items.map((it, idx) => (
              <View
                key={idx}
                style={[
                  styles.tableRow,
                  idx % 2 === 1 ? styles.tableRowEven : {},
                ]}
              >
                <Text
                  style={[
                    styles.tableCell,
                    { width: "5%", textAlign: "center" },
                  ]}
                >
                  {idx + 1}
                </Text>
                <View style={{ width: descWidth }}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
                    <Text style={styles.tableCellBold}>{it.name}</Text>
                    {it.isWholesaleApplied ? (
                      <Text
                        style={{
                          backgroundColor: "#E1F0E5",
                          color: "#116A33",
                          fontSize: 6.5,
                          fontFamily: "Helvetica-Bold",
                          paddingVertical: 1,
                          paddingHorizontal: 4,
                          borderRadius: 3,
                        }}
                      >
                        Wholesale
                      </Text>
                    ) : null}
                  </View>
                  {it.sku || it.batch ? (
                    <Text style={styles.tableCellSub}>
                      {[
                        it.sku ? `SKU: ${it.sku}` : "",
                        it.batch ? `Batch: ${it.batch}` : "",
                      ]
                        .filter(Boolean)
                        .join(" | ")}
                    </Text>
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.tableCell,
                    { width: "9%", textAlign: "center" },
                  ]}
                >
                  {it.quantity ?? 1} {displayUnit(it.unit)}
                </Text>
                <Text
                  style={[
                    styles.tableCell,
                    { width: "13%", textAlign: "right" },
                  ]}
                >
                  {pdfCurrency(Number(it.unitPrice) || 0)}
                </Text>
                {showDiscountColumn && (
                  <Text
                    style={[
                      styles.tableCell,
                      { width: "15%", textAlign: "right" },
                    ]}
                  >
                    {formatDocumentDiscountCell(it, "Rs. ")}
                  </Text>
                )}
                {showTaxColumn && (
                  <Text
                    style={[
                      styles.tableCell,
                      { width: "15%", textAlign: "right" },
                    ]}
                  >
                    {formatDocumentTaxCell(it, isGstActive, "Rs. ")}
                  </Text>
                )}
                <Text
                  style={[
                    styles.tableCellBold,
                    { width: "14%", textAlign: "right" },
                  ]}
                >
                  {pdfCurrency(Number(it.total) || 0)}
                </Text>
              </View>
            ))}
            {(showDiscountColumn || showTaxColumn) && (
              <View style={[styles.tableRow, { backgroundColor: "#FAFAFA" }]}>
                <Text
                  style={[
                    styles.tableCellBold,
                    { width: "5%", textAlign: "center" },
                  ]}
                />
                <Text style={[styles.tableCellBold, { width: descWidth }]}>
                  Total
                </Text>
                <Text style={[styles.tableCellBold, { width: "9%" }]} />
                <Text style={[styles.tableCellBold, { width: "13%" }]} />
                {showDiscountColumn && (
                  <Text
                    style={[
                      styles.tableCellBold,
                      { width: "15%", textAlign: "right" },
                    ]}
                  >
                    {colTotals.discountTotal !== undefined
                      ? pdfCurrency(colTotals.discountTotal)
                      : "-"}
                  </Text>
                )}
                {showTaxColumn && (
                  <Text
                    style={[
                      styles.tableCellBold,
                      { width: "15%", textAlign: "right" },
                    ]}
                  >
                    {colTotals.taxTotal !== undefined
                      ? pdfCurrency(colTotals.taxTotal)
                      : "-"}
                  </Text>
                )}
                <Text
                  style={[
                    styles.tableCellBold,
                    { width: "14%", textAlign: "right" },
                  ]}
                >
                  {colTotals.amountTotal !== undefined
                    ? pdfCurrency(colTotals.amountTotal)
                    : ""}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* 4. Notes & Summary Grid */}
        <View style={styles.bottomGrid}>
          <View style={styles.notesCol}>
            {resolvedInWords && (
              <View style={styles.notesBox}>
                <Text style={styles.notesTitle}>Amount In Words</Text>
                <Text style={styles.inWordsText}>
                  {pdfSafeText(resolvedInWords)}
                </Text>
              </View>
            )}
            {notes ? (
              <View style={styles.notesBox}>
                <Text style={styles.notesTitle}>Notes / Instructions</Text>
                <Text style={styles.notesBody}>{pdfSafeText(notes)}</Text>
              </View>
            ) : null}
            {terms ? (
              <View style={styles.notesBox}>
                <Text style={styles.notesTitle}>Terms & Conditions</Text>
                <Text style={styles.notesBody}>{pdfSafeText(terms)}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.totalsCol}>
            {subtotal !== undefined && (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Sub Total:</Text>
                <Text style={styles.totalsValue}>{pdfCurrency(subtotal)}</Text>
              </View>
            )}
            {discount ? (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Discount:</Text>
                <Text style={[styles.totalsValue, { color: "#B23A0A" }]}>
                  -{pdfCurrency(discount)}
                </Text>
              </View>
            ) : null}
            {tax && (
              <>
                {tax.withGst === false ? (
                  <View style={styles.totalsRow}>
                    <Text style={styles.totalsLabel}>Tax (GST Exempt):</Text>
                    <Text style={styles.totalsValue}>Rs. 0.00</Text>
                  </View>
                ) : (
                  <>
                    {tax.cgst ? (
                      <View style={styles.totalsRow}>
                        <Text style={styles.totalsLabel}>CGST:</Text>
                        <Text style={styles.totalsValue}>
                          {pdfCurrency(tax.cgst)}
                        </Text>
                      </View>
                    ) : null}
                    {tax.sgst ? (
                      <View style={styles.totalsRow}>
                        <Text style={styles.totalsLabel}>SGST:</Text>
                        <Text style={styles.totalsValue}>
                          {pdfCurrency(tax.sgst)}
                        </Text>
                      </View>
                    ) : null}
                    {tax.igst ? (
                      <View style={styles.totalsRow}>
                        <Text style={styles.totalsLabel}>IGST:</Text>
                        <Text style={styles.totalsValue}>
                          {pdfCurrency(tax.igst)}
                        </Text>
                      </View>
                    ) : null}
                    {!tax.cgst && !tax.sgst && !tax.igst && tax.taxAmount ? (
                      <View style={styles.totalsRow}>
                        <Text style={styles.totalsLabel}>Total Tax / GST:</Text>
                        <Text style={styles.totalsValue}>
                          {pdfCurrency(tax.taxAmount)}
                        </Text>
                      </View>
                    ) : null}
                  </>
                )}
              </>
            )}
            {shipping ? (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Shipping / Freight:</Text>
                <Text style={styles.totalsValue}>{pdfCurrency(shipping)}</Text>
              </View>
            ) : null}
            {otherCharges ? (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Other Charges:</Text>
                <Text style={styles.totalsValue}>
                  {pdfCurrency(otherCharges)}
                </Text>
              </View>
            ) : null}
            {roundOff !== undefined && roundOff !== 0 ? (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Round Off:</Text>
                <Text style={styles.totalsValue}>
                  {roundOff < 0 ? "-" : ""}
                  {pdfCurrency(Math.abs(roundOff))}
                </Text>
              </View>
            ) : null}

            <View style={styles.grandTotalRow}>
              <Text style={styles.grandTotalLabel}>Grand Total:</Text>
              <Text style={styles.grandTotalValue}>
                {pdfCurrency(grandTotal)}
              </Text>
            </View>

            {paidAmount !== undefined && (
              <View style={styles.paidRow}>
                <Text style={styles.paidLabel}>{paidAmountLabel}:</Text>
                <Text style={styles.paidValue}>{pdfCurrency(paidAmount)}</Text>
              </View>
            )}
            {balance !== undefined && (
              <View style={styles.paidRow}>
                <Text style={styles.balanceLabel}>{balanceLabel}:</Text>
                <Text style={styles.balanceValue}>{pdfCurrency(balance)}</Text>
              </View>
            )}
          </View>
        </View>

        {/* 5. Signatures */}
        <View style={styles.signaturesRow}>
          {secondarySignatoryLabel ? (
            <View style={styles.signBox}>
              <Text>{secondarySignatoryLabel}</Text>
            </View>
          ) : (
            <View style={{ width: 140 }} />
          )}
          <View style={styles.signBox}>
            {companySignature ? (
              <Image
                src={companySignature}
                style={{
                  position: "absolute",
                  bottom: "100%",
                  left: 20,
                  width: 100,
                  height: 36,
                  objectFit: "contain",
                }}
              />
            ) : null}
            <Text>{primarySignatoryLabel}</Text>
          </View>
        </View>

        {/* 6. Footer Notice */}
        <View style={styles.footer} fixed>
          <Text>
            Computer-generated document via YAA ERP. Issued on {pdfToday()}.
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
};
