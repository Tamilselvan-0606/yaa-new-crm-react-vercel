// landing/LandingPage.tsx — WEB_LANDING_PRINTER.md §6
import { Link } from 'react-router-dom';
import { ArrowRight, IndianRupee, ReceiptText, UsersRound } from 'lucide-react';
import { MarkedHeadline, Wordmark } from '../ui/ui';
import { BillPrinter } from './BillPrinter';
import './landing.css';

const FEATURES = [
  { icon: UsersRound, label: 'Leads' },
  { icon: ReceiptText, label: 'GST bills' },
  { icon: IndianRupee, label: 'Payments' },
];

/** Sign in goes to another page, so it is a link styled as the split button. */
export function LandingPage({ signInHref = '/login' }: { signInHref?: string }) {
  return (
    <div className="landing">
      <header className="landing__bar"><Wordmark /></header>
      <main className="landing__main">
        <div className="landing__floor" aria-hidden />
        <div className="landing__pitch"><MarkedHeadline before="Bills that get" marked="paid." /></div>
        <div className="landing__printer"><BillPrinter /></div>
        <div className="landing__cta on-ink">
          <ul className="landing__features">
            {FEATURES.map(({ icon: Icon, label }) => <li key={label}><Icon size={16} strokeWidth={2.2} aria-hidden />{label}</li>)}
          </ul>
          <Link className="split split--on-dark" to={signInHref}>
            <span className="split__label">Sign in</span>
            <span className="split__arrow"><ArrowRight size={22} strokeWidth={2.4} aria-hidden /></span>
          </Link>
        </div>
      </main>
    </div>
  );
}
