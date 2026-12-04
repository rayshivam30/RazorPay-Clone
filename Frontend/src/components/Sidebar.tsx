import { Activity, ArrowLeftRight, CreditCard, KeyRound, LayoutDashboard, LogOut, ReceiptText, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Brand } from './Brand';

const sections = [
  { label: 'Workspace', items: [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ReceiptText },
    { id: 'payments', label: 'Payments', icon: ArrowLeftRight },
    { id: 'refunds', label: 'Refunds', icon: RotateCcw },
    { id: 'operations', label: 'Operations', icon: Activity },
  ] },
  { label: 'Developer tools', items: [
    { id: 'checkout', label: 'Checkout simulator', icon: CreditCard },
    { id: 'vault', label: 'Card vault', icon: ShieldCheck },
    { id: 'apikeys', label: 'API keys', icon: KeyRound },
  ] },
] as const;

export type NavTab = (typeof sections)[number]['items'][number]['id'];

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ activeTab, setActiveTab, isOpen, onClose }: SidebarProps) {
  const { merchant, logout } = useAuth();
  const name = merchant?.businessName || merchant?.name || 'Merchant';

  return (
    <>
      {isOpen && <button type="button" aria-label="Close navigation" onClick={onClose} className="navigation-overlay" />}
      <aside className="workspace-sidebar" data-open={isOpen} id="workspace-navigation">
        <div className="sidebar-brand"><Brand /><button className="icon-button sidebar-close" onClick={onClose} aria-label="Close navigation"><X size={20} /></button></div>
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          {sections.map(({ label, items }) => (
            <div className="nav-section" key={label}>
              <p>{label}</p>
              {items.map(({ id, label: itemLabel, icon: Icon }) => (
                <button key={id} aria-current={id === activeTab ? 'page' : undefined} onClick={() => { setActiveTab(id); onClose(); }}>
                  <Icon size={18} /><span>{itemLabel}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-profile">
          <span className="profile-avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
          <div><strong>{name}</strong>{merchant?.email && <span>{merchant.email}</span>}</div>
          <button className="icon-button" onClick={logout} title="Sign out" aria-label="Sign out"><LogOut size={17} /></button>
        </div>
      </aside>
    </>
  );
}
