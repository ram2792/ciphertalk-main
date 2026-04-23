import React, { useContext, useMemo, useState } from 'react';
import { FiCopy, FiLock } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

import { AuthContext } from '../../context/AuthContext';

function copyToClipboard(text) {
  if (!text) return Promise.reject(new Error('Nothing to copy'));
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  // Fallback for older browsers
  return new Promise((resolve, reject) => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      resolve();
    } catch (err) {
      reject(err);
    }
  });
}

export default function ImportKeys() {
  const { importPrivateKey } = useContext(AuthContext);
  const navigate = useNavigate();

  const [privateKeyBase64, setPrivateKeyBase64] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copyMsg, setCopyMsg] = useState('');

  const storedPrivateKey = useMemo(() => localStorage.getItem('ct_private_key') || '', []);

  const handleImport = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    setIsSubmitting(true);
    const res = await importPrivateKey(privateKeyBase64);
    setIsSubmitting(false);

    if (!res.success) {
      setError(res.error || 'Failed to import keys');
      return;
    }

    setSuccess('🔑 Private key imported. Messages can now be decrypted on this device.');
    window.setTimeout(() => navigate('/chat', { replace: true }), 1200);
  };

  const doCopy = async (text) => {
    setCopyMsg('');
    try {
      await copyToClipboard(text);
      setCopyMsg('Copied to clipboard');
      window.setTimeout(() => setCopyMsg(''), 1500);
    } catch (_err) {
      setCopyMsg('Copy failed');
      window.setTimeout(() => setCopyMsg(''), 1500);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-navy-900">
      <div className="w-full max-w-lg bg-navy-800 border border-navy-600 rounded-3xl p-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-2xl bg-navy-700 border border-navy-600 flex items-center justify-center">
            <FiLock className="text-cipher-400" size={20} />
          </div>
          <h1 className="text-3xl font-mono font-semibold text-cipher-300">Import Keys</h1>
        </div>

        <p className="text-cipher-400 mb-5 text-sm">Paste your RSA private key to decrypt on this device.</p>

        {success && (
          <div className="mb-4 p-3 rounded-2xl border border-cipher-400/50 bg-navy-900 text-cipher-300 text-sm">
            {success}
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-2xl border border-red-500/30 bg-navy-900 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleImport} className="space-y-4">
          <div>
            <label className="text-muted-500 text-xs mb-1 block">Private Key (pkcs8 base64)</label>
            <textarea
              value={privateKeyBase64}
              onChange={(e) => setPrivateKeyBase64(e.target.value)}
              className="w-full min-h-[140px] px-3 py-2 bg-navy-900 border border-navy-600 rounded-2xl focus:outline-none focus:border-cipher-500 font-mono text-xs"
              placeholder="Paste the value from ct_private_key"
              spellCheck={false}
            />
            <div className="mt-2 text-muted-500 text-xs">
              Tip: keep your backup safe. The server never receives your private key.
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-cipher-500 hover:bg-cipher-400 disabled:opacity-70 disabled:cursor-not-allowed text-navy-900 font-semibold rounded-2xl px-4 py-2 border border-cipher-400/60 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <span className="inline-block w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
            ) : (
              'Import private key'
            )}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-navy-600">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs text-muted-500">
              Local backup value (if already imported on this device)
            </div>
            <div className="text-xs text-cipher-400">{copyMsg || ''}</div>
          </div>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="flex-1 bg-navy-900 border border-navy-600 text-cipher-300 rounded-2xl px-3 py-2 hover:border-cipher-500 disabled:opacity-60 disabled:cursor-not-allowed"
              disabled={!storedPrivateKey}
              onClick={() => doCopy(storedPrivateKey)}
            >
              <span className="inline-flex items-center gap-2">
                <FiCopy size={16} />
                Copy my ct_private_key
              </span>
            </button>
            <button
              type="button"
              className="bg-navy-900 border border-navy-600 text-muted-300 rounded-2xl px-3 py-2 hover:border-cipher-500"
              onClick={() => navigate('/chat')}
            >
              Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

