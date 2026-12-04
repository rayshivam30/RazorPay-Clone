import React, { useEffect, useState } from 'react';
import { KeyRound, Plus, Copy, Check, Trash2, AlertTriangle, ShieldCheck, X } from 'lucide-react';
import { apiKeyApi, getApiErrorMessage } from '../services/api';
import type { ApiKey, ApiKeyCreateResponse } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { ModalPortal } from '../components/ModalPortal';

export const ApiKeys: React.FC = () => {
  const { setActiveApiKey, clearActiveApiKey, apiKeyId: activeKeyId } = useAuth();
  const { showToast } = useToast();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [newKeyData, setNewKeyData] = useState<ApiKeyCreateResponse | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showRevoked, setShowRevoked] = useState(false);
  const [newKeyEnv, setNewKeyEnv] = useState<'TEST' | 'LIVE'>('TEST');
  const [keyToRevoke, setKeyToRevoke] = useState<{ id: string; keyIdString?: string } | null>(null);

  const fetchKeys = async () => {
    setLoading(true);
    setListError('');
    try {
      const data = await apiKeyApi.list();
      setKeys(data);
    } catch (err) {
      setListError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKeys();
  }, []);


  const visibleKeys = showRevoked ? keys : keys.filter((k) => k.enabled !== false);

  const handleGenerateKey = async () => {
    setUpdating(true);
    try {
      const res = await apiKeyApi.create({ environment: newKeyEnv });
      setNewKeyData(res);
      setActiveApiKey(res.keyId, res.keySecret);
      showToast(`Generated new ${newKeyEnv} API key successfully!`, 'success');
      fetchKeys();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setUpdating(false);
    }
  };

  const confirmRevoke = async () => {
    if (!keyToRevoke) return;
    setUpdating(true);
    try {
      await apiKeyApi.revoke(keyToRevoke.id);
      if (activeKeyId === keyToRevoke.keyIdString) {
        clearActiveApiKey();
      }
      showToast('API Key revoked successfully', 'info');
      fetchKeys();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to revoke API key', 'error');
    } finally {
      setUpdating(false);
      setKeyToRevoke(null);
    }
  };

  const handleRotate = async (keyId: string) => {
    setUpdating(true);
    try {
      const res = await apiKeyApi.rotate(keyId);
      setNewKeyData(res);
      setActiveApiKey(res.keyId, res.keySecret);
      showToast('API Key rotated successfully!', 'success');
      fetchKeys();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setUpdating(false);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField((field) => field === label ? null : field), 2000);
    } catch {
      showToast('Select the credential text to copy it.', 'info');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="page-heading">
        <div>
          <h1>API keys</h1>
          <p className="text-xs text-muted mt-0.5">
            Generate, rotate, or revoke gateway credentials.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:flex-nowrap sm:gap-4">
          <label className="flex items-center gap-2 text-xs text-muted select-none cursor-pointer">
            <input
              type="checkbox"
              checked={showRevoked}
              onChange={(e) => setShowRevoked(e.target.checked)}
              className="rounded bg-soft border-field text-blue-600 focus:ring-0"
            />
            <span>Show revoked</span>
          </label>

          <select
            aria-label="Key environment"
            value={newKeyEnv}
            onChange={(e) => setNewKeyEnv(e.target.value as 'TEST' | 'LIVE')}
            className="bg-soft border border-line rounded-lg px-3 py-2 text-xs text-muted focus:outline-none cursor-pointer"
          >
            <option value="TEST">Test</option>
            <option value="LIVE">Live</option>
          </select>

          <button
            onClick={handleGenerateKey}
            disabled={updating}
            className="button button-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Generate key</span>
          </button>
        </div>
      </div>

      <div className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-[680px] w-full text-left text-xs text-muted">
            <thead className="bg-soft/80 text-muted font-semibold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="py-3.5 px-4">Key ID</th>
                <th className="py-3.5 px-4">Environment</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Active Selection</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 font-mono">
              {loading || listError || visibleKeys.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-subtle font-sans">
                    {loading ? 'Loading API keys…' : listError || 'No API keys to show. Generate a key to get started.'}
                  </td>
                </tr>
              ) : (
                visibleKeys.map((key) => {
                  const isActive = activeKeyId === key.keyId;
                  return (
                    <tr key={key.id} className="hover:bg-soft/40 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-ink min-w-64">
                        <div className="flex items-center gap-2">
                          <KeyRound className="w-4 h-4 text-subtle shrink-0" />
                          <span className="break-all">{key.keyId}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-sans">
                        <span className="px-2 py-0.5 rounded bg-tint text-muted font-medium">
                          {key.environment}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-sans">
                        {key.enabled !== false ? (
                          <span className="badge-captured px-2.5 py-1 rounded-md text-[0.75rem] font-bold">
                            ENABLED
                          </span>
                        ) : (
                          <span className="badge-failed px-2.5 py-1 rounded-md text-[0.75rem] font-bold">
                            REVOKED
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-sans">
                        {isActive && key.enabled !== false ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[0.75rem] font-bold">
                            <ShieldCheck className="w-3 h-3" /> ACTIVE IN SESSION
                          </span>
                        ) : (
                          <span className="text-subtle text-[0.8125rem]">Inactive</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-sans space-x-2">
                        {key.enabled !== false ? (
                          <>
                            <button
                              onClick={() => handleRotate(key.id)}
                              disabled={updating}
                              className="px-2.5 py-1 rounded-lg bg-tint hover:bg-line text-muted text-xs font-semibold"
                            >
                              Rotate
                            </button>
                            <button
                              onClick={() => setKeyToRevoke({ id: key.id, keyIdString: key.keyId })}
                              disabled={updating}
                              className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20"
                              title="Revoke Key"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="text-subtle text-xs italic">Disabled</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Revocation Confirmation Modal */}
      {keyToRevoke && (
        <ModalPortal label="Revoke API key" onClose={() => setKeyToRevoke(null)}>
        <div 
          onClick={() => setKeyToRevoke(null)}
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto bg-[#211938]/60 backdrop-blur-sm animate-fadeIn"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-surface border border-red-500/30 rounded-2xl p-4 sm:p-6 shadow-2xl text-ink space-y-4 relative my-auto max-h-[92vh] sm:max-h-[85vh] overflow-y-auto"
          >
            <button
              onClick={() => setKeyToRevoke(null)}
              aria-label="Close dialog"
              className="absolute top-4 right-4 p-1 text-muted hover:text-ink rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-bold text-base text-ink">Revoke API Key?</h3>
              <p className="text-xs text-muted">
                Are you sure you want to revoke this API key? Applications using it will immediately lose access.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setKeyToRevoke(null)}
                className="flex-1 py-2.5 rounded-xl bg-soft border border-line hover:bg-tint text-xs font-semibold text-muted"
              >
                Cancel
              </button>
              <button
                onClick={confirmRevoke}
                disabled={updating}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
              >
                Revoke Key
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* New Key Generated Modal */}
      {newKeyData && (
        <ModalPortal label="New API key" onClose={() => setNewKeyData(null)}>
        <div 
          onClick={() => setNewKeyData(null)}
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto bg-[#211938]/60 backdrop-blur-sm animate-fadeIn"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface border border-blue-500/40 rounded-2xl p-4 sm:p-6 shadow-2xl text-ink space-y-4 relative my-auto max-h-[92vh] sm:max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-ink">API Key Pair Generated</h3>
                <p className="text-xs text-amber-400 flex items-center gap-1 mt-0.5">
                  <AlertTriangle className="w-3 h-3" /> Save your Key Secret now. It won't be shown again!
                </p>
              </div>
            </div>

            <div className="bg-soft border border-line rounded-xl p-4 space-y-3 font-mono text-xs">
              <div>
                <span className="text-subtle text-[0.75rem] uppercase block mb-1">Key ID</span>
                <div className="flex items-center gap-3 bg-soft p-2.5 rounded-lg border border-line text-ink">
                  <span className="min-w-0 flex-1 break-all leading-5">{newKeyData.keyId}</span>
                  <button
                    onClick={() => copyToClipboard(newKeyData.keyId, 'keyId')}
                    aria-label="Copy key ID"
                    className="shrink-0 text-muted hover:text-ink"
                  >
                    {copiedField === 'keyId' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <span className="text-subtle text-[0.75rem] uppercase block mb-1">Key Secret</span>
                <div className="flex items-center gap-3 bg-soft p-2.5 rounded-lg border border-line text-emerald-400 font-bold">
                  <span className="min-w-0 flex-1 break-all leading-5">{newKeyData.keySecret}</span>
                  <button
                    onClick={() => copyToClipboard(newKeyData.keySecret, 'keySecret')}
                    aria-label="Copy key secret"
                    className="shrink-0 text-muted hover:text-ink"
                  >
                    {copiedField === 'keySecret' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              onClick={() => setNewKeyData(null)}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
            >
              Done & Active in Session
            </button>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
};
