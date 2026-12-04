import { FlaskConical, KeyRound, Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface HeaderProps {
  title: string;
  navigationOpen: boolean;
  onOpenNavigation: () => void;
  onOpenKeys: () => void;
}

export function Header({ title, navigationOpen, onOpenNavigation, onOpenKeys }: HeaderProps) {
  const { apiKeyId } = useAuth();
  const environment = apiKeyId?.startsWith('rzp_live_') ? 'Live key' : 'Test key';

  return (
    <header className="workspace-header">
      <div className="workspace-location">
        <button className="icon-button navigation-trigger" aria-label="Open navigation" aria-controls="workspace-navigation" aria-expanded={navigationOpen} onClick={onOpenNavigation}><Menu size={21} /></button>
        <span className="header-parent">Workspace</span><span className="header-divider" aria-hidden="true">/</span><strong>{title}</strong>
      </div>
      <button className="environment environment-button" onClick={onOpenKeys}>
        {apiKeyId ? <FlaskConical size={15} /> : <KeyRound size={15} />}
        {apiKeyId ? environment : 'Connect API key'}
      </button>
    </header>
  );
}
