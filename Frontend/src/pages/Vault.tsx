import React, { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { vaultApi } from '../services/api';
import { getSavedVaultCards, addSavedVaultCard, removeSavedVaultCard } from '../services/vaultStore';
import type { TokenizeResponse } from '../types';
import { useToast } from '../components/Toast';

export function Vault({ hasKey, onOpenKeys }: { hasKey: boolean; onOpenKeys: () => void }) {
  const { showToast } = useToast();
  const [tokens, setTokens] = useState<TokenizeResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cardNumber, setCardNumber] = useState('4111 1111 1111 1111');
  const [expiryMonth, setExpiryMonth] = useState('11');
  const [expiryYear, setExpiryYear] = useState(String(new Date().getFullYear() + 2));
  const [cardHolderName, setCardHolderName] = useState('Sarah Jenkins');
  const [cvv, setCvv] = useState('456');

  useEffect(() => {
    setTokens(getSavedVaultCards());
  }, []);

  const handleDeleteCard = (tokenToDelete: string) => {
    const updated = removeSavedVaultCard(tokenToDelete);
    setTokens(updated);
    showToast('Saved card removed from this browser', 'info');
  };

  const handleTokenize = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const cleanPan = cardNumber.replace(/\s+/g, '');
    const monthInt = parseInt(expiryMonth, 10);
    const yearInt = parseInt(expiryYear, 10);

    if (isNaN(monthInt) || monthInt < 1 || monthInt > 12) {
      setError('Expiry month must be between 1 and 12');
      setLoading(false);
      return;
    }
    if (isNaN(yearInt) || yearInt < new Date().getFullYear()) {
      setError('Enter the current year or a future year.');
      setLoading(false);
      return;
    }

    let res: TokenizeResponse;
    try {
      res = await vaultApi.tokenize({
        pan: cleanPan,
        cvv: cvv.trim(),
        expiryMonth: monthInt,
        expiryYear: yearInt,
        cardHolderName: cardHolderName.trim(),
      });
    } catch (err: any) {
      setError(err?.userFriendlyMessage || err?.response?.data?.errorDescription || err?.message || 'Unable to save card to the payment vault.');
      setLoading(false);
      return;
    }

    const prevCount = tokens.length;
    const updated = addSavedVaultCard(res);
    setTokens(updated);
    if (updated.length > prevCount) {
      showToast(`Card •••• ${res.lastFour} saved to Vault!`, 'success');
    } else {
      showToast(`Card •••• ${res.lastFour} already in Vault (updated)!`, 'info');
    }
    setLoading(false);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="page-heading">
        <div>
          <h1>Card vault</h1>
          <p>Tokenize test cards to reuse their masked details in checkout.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="panel p-4 sm:p-6  space-y-4">
          <h3 className="font-bold text-ink text-base">Tokenize a test card</h3>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400 font-mono">
              {error}
            </div>
          )}

          {!hasKey ? <div className="space-y-3"><p className="text-muted">Generate an API key to save a new test card.</p><button className="button button-primary" onClick={onOpenKeys}>Manage API keys</button></div> : <form onSubmit={handleTokenize} className="space-y-4">
            <div>
              <label htmlFor="vault-pan" className="text-xs text-muted block mb-1">Test card number</label>
              <input
                id="vault-pan"
                type="text"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                placeholder="4532 8901 2345 6789"
                className="w-full bg-soft border border-field/80 rounded-xl px-3 py-2.5 text-sm text-ink font-mono focus:border-blue-500 focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="vault-month" className="text-xs text-muted block mb-1">Expiry month</label>
                <input
                  id="vault-month"
                  type="number"
                  min="1"
                  max="12"
                  value={expiryMonth}
                  onChange={(e) => setExpiryMonth(e.target.value)}
                  placeholder="11"
                  className="w-full bg-soft border border-field/80 rounded-xl px-3 py-2.5 text-sm text-ink font-mono focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label htmlFor="vault-year" className="text-xs text-muted block mb-1">Expiry year</label>
                <input
                  id="vault-year"
                  type="number"
                  min={new Date().getFullYear()}
                  value={expiryYear}
                  onChange={(e) => setExpiryYear(e.target.value)}
                  className="w-full bg-soft border border-field/80 rounded-xl px-3 py-2.5 text-sm text-ink font-mono focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label htmlFor="vault-cvv" className="text-xs text-muted block mb-1">CVV</label>
                <input
                  id="vault-cvv"
                  type="password"
                  maxLength={4}
                  value={cvv}
                  onChange={(e) => setCvv(e.target.value)}
                  placeholder="456"
                  className="w-full bg-soft border border-field/80 rounded-xl px-3 py-2.5 text-sm text-ink font-mono focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="vault-holder" className="text-xs text-muted block mb-1">Cardholder name</label>
              <input
                id="vault-holder"
                type="text"
                value={cardHolderName}
                onChange={(e) => setCardHolderName(e.target.value)}
                placeholder="Sarah Jenkins"
                className="w-full bg-soft border border-field/80 rounded-xl px-3 py-2.5 text-sm text-ink focus:border-blue-500 focus:outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white  flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Tokenize card'}
            </button>
          </form>}
        </div>

        <div className="panel p-4 sm:p-6  space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-ink text-base">Saved cards</h3>
            <span className="text-xs text-subtle font-mono">{tokens.length} Saved</span>
          </div>

          <div className="space-y-3">
            {tokens.length === 0 ? (
              <div className="py-12 text-center text-subtle text-xs">
                No test cards saved on this browser.
              </div>
            ) : (
              tokens.map((token, idx) => (
                <div
                  key={token.token || idx}
                  className="bg-gradient-to-r from-soft to-tint border border-line rounded-xl p-4 space-y-2 relative group"
                >
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <span className="text-xs font-bold text-blue-400 uppercase">{token.brand || 'Card'}</span>
                    <div className="flex items-center gap-2">
                      <span className="max-w-44 truncate text-[0.75rem] text-subtle font-mono">Token: {token.token}</span>
                      <button
                        onClick={() => handleDeleteCard(token.token)}
                        className="p-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all"
                        title="Remove saved card"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="font-mono text-base font-bold text-ink tracking-widest">
                    •••• •••• •••• {token.lastFour || '••••'}
                  </div>

                  <div className="flex flex-col gap-1 sm:flex-row sm:justify-between text-xs text-muted pt-1">
                    <span>{token.cardHolderName || '—'}</span>
                    <span>Expires {token.expiryMonth}/{token.expiryYear}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
