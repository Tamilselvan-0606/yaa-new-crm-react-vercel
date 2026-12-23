// landing/BillPrinter.tsx — WEB_LANDING_PRINTER.md §4
import { useId, useState } from 'react';
import './bill-printer.css';

const ITEMS = [
  { name: 'Cotton shirt', qty: 2, amount: 1000 },
  { name: 'Water bottle', qty: 1, amount: 190 },
];
const SUBTOTAL = ITEMS.reduce((sum, i) => sum + i.amount, 0);
const GST = SUBTOTAL * 0.18;
const money = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Widths of alternating dark and light bars. Decorative, not a real code. */
const BARS = [2, 1, 3, 1, 1, 2, 4, 1, 2, 1, 3, 2, 1, 1, 4, 2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 4, 1, 2];

/** 18 teeth, 12 wide and 8 deep. */
const TORN_EDGE = `M0 0 ${Array.from({ length: 18 }, (_, i) => `L${i * 12 + 6} 8 L${(i + 1) * 12} 0`).join(' ')} Z`;

// `key` is declared because this project has no @types/react to add it implicitly.
const Line = ({ left, right, total }: { left: string; right: string; total?: boolean; key?: string }) => (
  <span className={total ? 'bill__line bill__line--total' : 'bill__line'}><span>{left}</span><span>{right}</span></span>
);

function Bill() {
  return (
    <span className="bill">
      <span className="bill__paper">
        <span className="bill__shop">SAMPLE BILL</span>
        <span className="bill__number">Invoice 0001</span>
        <span className="bill__dashes" />
        {ITEMS.map(i => <Line key={i.name} left={`${i.name} x${i.qty}`} right={money(i.amount)} />)}
        <span className="bill__dashes" />
        <Line left="Subtotal" right={money(SUBTOTAL)} />
        <Line left="GST 18%" right={money(GST)} />
        <span className="bill__dashes" />
        <Line left="TOTAL" right={`₹${money(SUBTOTAL + GST)}`} total />
        <span className="bill__barcode">{BARS.map((w, i) => <i key={i} style={{ flexGrow: w }} />)}</span>
      </span>
      <svg className="bill__torn" viewBox="0 0 216 8" preserveAspectRatio="none"><path d={TORN_EDGE} fill="#fff" /></svg>
      <span className="bill__stamp">PAID</span>
    </span>
  );
}

function PrinterBody() {
  // React's ids contain characters that are not valid inside url(#...).
  const id = `pr${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className="printer__body" viewBox="0 0 300 148">
      <defs>
        <linearGradient id={`${id}lid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5c97b1" /><stop offset="1" stopColor="#2f6a85" />
        </linearGradient>
        <linearGradient id={`${id}front`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24566d" /><stop offset="1" stopColor="#0e2a38" />
        </linearGradient>
        <linearGradient id={`${id}roll`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fb2c8" /><stop offset=".5" stopColor="#3f7c97" /><stop offset="1" stopColor="#24566d" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="140" rx="136" ry="7" opacity=".22" />
      {/* Lid, seen from slightly above */}
      <path d="M52 12 Q54 6 62 6 H238 Q246 6 248 12 L286 62 H14 Z" fill={`url(#${id}lid)`} />
      {/* Raised cover over the paper roll, with a highlight on its top edge */}
      <path d="M78 18 Q80 13 86 13 H214 Q220 13 222 18 L238 46 Q240 52 232 52 H68 Q60 52 62 46 Z" fill={`url(#${id}roll)`} />
      <path d="M86 16 H214" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" strokeLinecap="round" />
      {/* Front */}
      <path d="M14 62 H286 V124 Q286 138 272 138 H28 Q14 138 14 124 Z" fill={`url(#${id}front)`} />
      <path d="M14 62 H286" stroke="#9cc7d9" strokeOpacity=".8" strokeWidth="1.5" />
      {/* Button */}
      <rect x="30" y="73" width="34" height="9" rx="4.5" fill="#0a1e28" />
      <rect x="31" y="73" width="32" height="7" rx="3.5" fill="#3f7c97" />
      {/* Paper slot */}
      <rect x="32" y="90" width="236" height="16" rx="8" fill="#3f7c97" />
      <rect x="33.5" y="91.5" width="233" height="13" rx="6.5" fill="#06141b" />
    </svg>
  );
}

/** Prints a sample bill once, then again on each click. Its parent needs a set height: it scales to fit. */
export function BillPrinter() {
  const [run, setRun] = useState(0);
  return (
    <div className="printer-stage">
      <button type="button" className="printer" aria-label="Sample bill, printed and marked paid. Print it again" onClick={() => setRun(r => r + 1)}>
        {/* A new key remounts the moving parts, which restarts their CSS animations together. */}
        <span key={run} className="printer__machine" aria-hidden>
          <PrinterBody />
          <span className="printer__light" />
          <span className="printer__feed"><Bill /></span>
        </span>
      </button>
    </div>
  );
}
