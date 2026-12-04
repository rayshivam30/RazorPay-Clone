import { useState, type FormEvent } from 'react';
import { Activity, ArrowLeft, CreditCard, KeyRound, Loader2 } from 'lucide-react';
import { Brand } from '../components/Brand';
import { useAuth } from '../context/AuthContext';
import { authApi, getApiErrorMessage } from '../services/api';
import type { BusinessType } from '../types';

export type AuthMode = 'signin' | 'signup';

interface AuthPageProps {
  mode: AuthMode;
  onChangeMode: (mode: AuthMode) => void;
  onBackToLanding: () => void;
}

const businessTypes: { value: BusinessType; label: string }[] = [
  { value: 'PROPRIETORSHIP', label: 'Sole proprietorship' },
  { value: 'PARTNERSHIP', label: 'Partnership' },
  { value: 'PRIVATE_LIMITED', label: 'Private limited' },
  { value: 'PUBLIC_LIMITED', label: 'Public limited' },
  { value: 'LLP', label: 'LLP' },
  { value: 'TRUST', label: 'Trust' },
];

export function AuthPage({ mode, onChangeMode, onBackToLanding }: AuthPageProps) {
  const { login } = useAuth();
  const isLogin = mode === 'signin';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email')).trim();
    const password = String(fields.get('password'));
    setError('');
    setLoading(true);

    try {
      const newMerchant = isLogin ? undefined : await authApi.signup({
        email,
        password,
        name: String(fields.get('name')).trim(),
        businessName: String(fields.get('businessName')).trim() || undefined,
        businessType: String(fields.get('businessType')),
      });
      if (newMerchant) onChangeMode('signin');
      const { accessToken } = await authApi.login({ email, password });
      const merchant = newMerchant ?? await authApi.me(accessToken);
      login(accessToken, merchant);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-content">
        <header className="auth-header">
          <button className="brand-link" onClick={onBackToLanding} aria-label="GatewayLab home"><Brand /></button>
          <button className="button button-quiet" onClick={onBackToLanding}><ArrowLeft size={16} /> Back to home</button>
        </header>
        <main className="auth-main">
          <h1>{isLogin ? 'Sign in to your workspace' : 'Create a workspace'}</h1>
          <p>{isLogin ? 'Access your payments and gateway tools.' : 'Set up a merchant account to run test transactions.'}</p>
          <form className="auth-form" onSubmit={handleSubmit}>
            {!isLogin && <label>Full name<input name="name" autoComplete="name" maxLength={50} required /></label>}
            <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@company.com" required /></label>
            <label>Password<input name="password" type="password" autoComplete={isLogin ? 'current-password' : 'new-password'} minLength={isLogin ? undefined : 8} placeholder={isLogin ? 'Enter your password' : 'At least 8 characters'} required /></label>
            {!isLogin && (
              <>
                <label>Business name <span>(optional)</span><input name="businessName" autoComplete="organization" maxLength={50} /></label>
                <label>Business type<select name="businessType" defaultValue="PROPRIETORSHIP">{businessTypes.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
              </>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary" disabled={loading} type="submit">{loading && <Loader2 size={17} className="animate-spin" />}{isLogin ? 'Sign in' : 'Create workspace'}</button>
          </form>
          <p className="auth-switch">{isLogin ? 'New to GatewayLab?' : 'Already have a workspace?'} <button className="text-button" disabled={loading} onClick={() => { setError(''); onChangeMode(isLogin ? 'signup' : 'signin'); }}>{isLogin ? 'Create an account' : 'Sign in'}</button></p>
        </main>
      </div>
      <aside className="auth-aside">
        <div>
          <span className="auth-aside-icon"><CreditCard size={27} /></span>
          <h2>Explore the full payment flow.</h2>
          <ul>
            <li><CreditCard size={18} /> Simulate Card, UPI, and NetBanking payments</li>
            <li><Activity size={18} /> Track refunds, settlements, and webhooks</li>
            <li><KeyRound size={18} /> Manage keys for the gateway API</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
