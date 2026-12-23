import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';
import { numberToWordsIndian, pdfToday } from '../../../utils/printUtils';
import { formatPhoneNumber } from '../../../utils/fieldValidators';

export interface PaymentReceiptOptions {
  receiptNo: string;
  paymentDate: string; // already formatted DD/MM/YYYY
  dueDate?: string;
  status?: string;
  statusColor?: 'emerald' | 'amber' | 'purple' | 'slate';
  customerName: string;
  paymentMethod?: string;
  description?: string;
  totalAmount: number;
  paidAmount: number;
  notes?: string;

  companyName?: string;
  companySubtitle?: string;
  companyAddress?: string;
  companyGstin?: string;
  companyPhone?: string;
  companyEmail?: string;
  companyLogo?: string;
}

const PURPLE = '#153A4C';

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 48,
    paddingHorizontal: 40,
    fontSize: 9,
    fontFamily: 'Helvetica',
    color: '#494949',
    backgroundColor: '#FFFFFF',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 2,
    borderBottomColor: PURPLE,
    paddingBottom: 14,
    marginBottom: 18,
  },
  companyCol: { width: '58%', flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  companyLogo: {
    width: 44,
    height: 44,
    objectFit: 'contain',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 2,
    backgroundColor: '#FFFFFF',
  },
  companyTextWrap: { flex: 1 },
  companyName: { fontSize: 17, fontFamily: 'Helvetica-Bold', color: PURPLE, marginBottom: 3 },
  companyText: { fontSize: 8, color: '#666666', lineHeight: 1.45 },
  titleCol: { width: '40%', alignItems: 'flex-end' },
  title: { fontSize: 15, fontFamily: 'Helvetica-Bold', color: '#14242D', letterSpacing: 0.5 },
  number: { fontSize: 10, fontFamily: 'Helvetica-Bold', color: PURPLE, marginTop: 4 },
  badge: {
    marginTop: 7,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 6,
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
  },

  // Two cards
  cardsRow: { flexDirection: 'row', gap: 14, marginBottom: 16 },
  card: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#DDDDDD',
    backgroundColor: '#FAFAFA',
    borderRadius: 6,
    padding: 12,
  },
  cardTitle: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: PURPLE,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingBottom: 6,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#DDDDDD',
  },
  partyName: { fontSize: 13, fontFamily: 'Helvetica-Bold', color: '#14242D' },
  partySub: { fontSize: 8, color: '#666666', marginTop: 4 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  detailLabel: { fontSize: 8.5, color: '#666666' },
  detailValue: { fontSize: 8.5, fontFamily: 'Helvetica-Bold', color: '#14242D', maxWidth: '60%', textAlign: 'right' },

  // Amount highlight
  amountBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: PURPLE,
    borderRadius: 6,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  amountLabel: { fontSize: 8, color: '#DCE6EA', fontFamily: 'Helvetica-Bold', textTransform: 'uppercase', letterSpacing: 0.6 },
  amountWords: { fontSize: 8.5, color: '#FFFFFF', marginTop: 4, maxWidth: 300 },
  amountValue: { fontSize: 20, fontFamily: 'Helvetica-Bold', color: '#FFFFFF' },

  // Table
  table: { borderWidth: 1, borderColor: '#DDDDDD', borderRadius: 6, marginBottom: 16, overflow: 'hidden' },
  tHead: { flexDirection: 'row', backgroundColor: '#E9EFF2', paddingVertical: 7, paddingHorizontal: 12 },
  tHeadText: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: PURPLE, textTransform: 'uppercase', letterSpacing: 0.5 },
  tRow: { flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: '#DDDDDD' },
  tTotal: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: '#DDDDDD',
    backgroundColor: '#FAFAFA',
  },
  cellDesc: { width: '70%', fontSize: 9, color: '#14242D' },
  cellAmt: { width: '30%', textAlign: 'right', fontSize: 9, color: '#14242D' },
  boldText: { fontFamily: 'Helvetica-Bold' },

  notesBox: {
    borderWidth: 1,
    borderColor: '#DDDDDD',
    backgroundColor: '#FAFAFA',
    borderRadius: 6,
    padding: 10,
    marginBottom: 16,
  },
  notesTitle: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: '#666666', textTransform: 'uppercase', marginBottom: 4 },
  notesText: { fontSize: 8.5, color: '#494949', lineHeight: 1.4 },

  signRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 34 },
  signBox: {
    width: 150,
    borderTopWidth: 1,
    borderTopColor: '#666666',
    paddingTop: 5,
    textAlign: 'center',
    fontSize: 8,
    color: '#494949',
  },

  footer: {
    position: 'absolute',
    bottom: 22,
    left: 40,
    right: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 0.5,
    borderTopColor: '#DDDDDD',
    paddingTop: 5,
    fontSize: 7,
    color: '#666666',
  },
});

const BADGE: Record<string, { backgroundColor: string; color: string }> = {
  emerald: { backgroundColor: '#E1F0E5', color: '#116A33' },
  amber: { backgroundColor: '#F7EDD8', color: '#8A5100' },
  purple: { backgroundColor: '#E9EFF2', color: '#153A4C' },
  slate: { backgroundColor: '#E9EFF2', color: '#494949' },
};

const pdfSafe = (v?: string | number | null): string =>
  v == null ? '' : String(v).replace(/₹\s*/g, 'Rs. ');

const money = (n: number) =>
  `Rs. ${(Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const PaymentReceiptPDF: React.FC<{ options: PaymentReceiptOptions }> = ({ options }) => {
  const {
    receiptNo,
    paymentDate,
    dueDate,
    status,
    statusColor = 'slate',
    customerName,
    paymentMethod,
    description,
    totalAmount,
    paidAmount,
    notes,
    companyName = '',
    companySubtitle = '',
    companyAddress = '',
    companyGstin = '',
    companyPhone = '',
    companyEmail = '',
    companyLogo = '',
  } = options;

  const formattedPhone = formatPhoneNumber(companyPhone);
  const contact = [companyGstin ? `GSTIN: ${companyGstin}` : '', formattedPhone ? `Phone: ${formattedPhone}` : '']
    .filter(Boolean)
    .join('  |  ');

  const details: { label: string; value: string }[] = [
    { label: 'Receipt No', value: receiptNo },
    { label: 'Payment Date', value: paymentDate },
    ...(dueDate ? [{ label: 'Due Date', value: dueDate }] : []),
    ...(paymentMethod ? [{ label: 'Payment Mode', value: paymentMethod }] : []),
  ];

  return (
    <Document title={`Payment Receipt - ${receiptNo}`} author={companyName}>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.companyCol}>
            {companyLogo ? <Image src={companyLogo} style={styles.companyLogo} /> : null}
            <View style={styles.companyTextWrap}>
              <Text style={styles.companyName}>{companyName}</Text>
              {companySubtitle ? <Text style={styles.companyText}>{companySubtitle}</Text> : null}
              {companyAddress ? <Text style={styles.companyText}>{companyAddress}</Text> : null}
              {contact ? <Text style={styles.companyText}>{contact}</Text> : null}
              {companyEmail ? <Text style={styles.companyText}>Email: {companyEmail}</Text> : null}
            </View>
          </View>
          <View style={styles.titleCol}>
            <Text style={styles.title}>PAYMENT RECEIPT</Text>
            <Text style={styles.number}># {receiptNo}</Text>
            {status ? <Text style={[styles.badge, BADGE[statusColor] || BADGE.slate]}>{status}</Text> : null}
          </View>
        </View>

        {/* Received from + payment details */}
        <View style={styles.cardsRow}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Received From</Text>
            <Text style={styles.partyName}>{customerName}</Text>
            <Text style={styles.partySub}>Thank you for your payment.</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Payment Details</Text>
            {details.map((d) => (
              <View key={d.label} style={styles.detailRow}>
                <Text style={styles.detailLabel}>{d.label}</Text>
                <Text style={styles.detailValue}>{d.value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Amount highlight */}
        <View style={styles.amountBox}>
          <View>
            <Text style={styles.amountLabel}>Amount Received</Text>
            <Text style={styles.amountWords}>{numberToWordsIndian(paidAmount)}</Text>
          </View>
          <Text style={styles.amountValue}>{money(paidAmount)}</Text>
        </View>

        {/* Summary table */}
        <View style={styles.table}>
          <View style={styles.tHead}>
            <Text style={[styles.tHeadText, { width: '70%' }]}>Description</Text>
            <Text style={[styles.tHeadText, { width: '30%', textAlign: 'right' }]}>Amount</Text>
          </View>
          <View style={styles.tRow}>
            <Text style={styles.cellDesc}>{pdfSafe(description) || 'Payment received'}</Text>
            <Text style={styles.cellAmt}>{money(totalAmount)}</Text>
          </View>
          <View style={styles.tTotal}>
            <Text style={[styles.cellDesc, styles.boldText]}>Amount Paid</Text>
            <Text style={[styles.cellAmt, styles.boldText, { color: '#116A33' }]}>{money(paidAmount)}</Text>
          </View>
        </View>

        {notes ? (
          <View style={styles.notesBox}>
            <Text style={styles.notesTitle}>Notes</Text>
            <Text style={styles.notesText}>{pdfSafe(notes)}</Text>
          </View>
        ) : null}

        <View style={styles.signRow}>
          <View style={styles.signBox}>
            <Text>Authorized Signatory</Text>
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text>Computer-generated receipt via YAA ERP. Issued on {pdfToday()}.</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
};
