import { lazy, Suspense, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import type { AuthMode } from './pages/Auth';
import type { PaymentMethod } from './types';

const Workspace = lazy(() => import('./Workspace'));
const AuthPage = lazy(() => import('./pages/Auth').then((module) => ({ default: module.AuthPage })));
const CheckoutModal = lazy(() => import('./components/CheckoutModal').then((module) => ({ default: module.CheckoutModal })));

function PublicPortal() {
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  if (authMode) return <AuthPage mode={authMode} onChangeMode={setAuthMode} onBackToLanding={() => setAuthMode(null)} />;
  return <>
    <LandingPage onSignIn={() => setAuthMode('signin')} onCreateAccount={() => setAuthMode('signup')} onOpenCheckoutDemo={setMethod} />
    {method && <Suspense fallback={<p className="loading-overlay" role="status">Opening checkout…</p>}>
      <CheckoutModal checkout={{ demo: true, amount: 1500, method }} onClose={() => setMethod(null)} />
    </Suspense>}
  </>;
}

function Portal() {
  const { token } = useAuth();
  return <Suspense fallback={<main className="portal-loading" role="status">Loading {token ? 'workspace' : 'sign-in'}…</main>}>
    {token ? <Workspace key={token} /> : <PublicPortal />}
  </Suspense>;
}

export default function App() {
  return <AuthProvider><Portal /></AuthProvider>;
}
