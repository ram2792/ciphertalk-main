import React, { useContext, useState } from 'react';
import { FiLock } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';

import { AuthContext } from '../../context/AuthContext';

export default function Login() {
  const { login, noPrivateKey } = useContext(AuthContext);
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    const res = await login(email, password);
    setIsSubmitting(false);

    if (!res.success) {
      setError(res.error || 'Login failed');
      return;
    }

    navigate('/chat', { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-navy-900">
      <div className="w-full max-w-md bg-navy-800 border border-navy-600 rounded-3xl p-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-2xl bg-navy-700 border border-navy-600 flex items-center justify-center">
            <FiLock className="text-cipher-400" size={20} />
          </div>
          <h1 className="text-3xl font-mono font-semibold text-cipher-300">CipherTalk</h1>
        </div>
        <p className="text-cipher-400 mb-5 text-sm">Welcome back</p>

        {noPrivateKey && (
          <div className="mb-4">
            <div className="p-3 rounded-2xl border border-yellow-500/30 bg-navy-900 text-yellow-300 text-sm">
              ⚠️ No encryption keys found on this device. Messages from your other devices cannot be decrypted here.
            </div>
            <div className="mt-3">
              <Link
                to="/import-keys"
                className="inline-flex items-center justify-center w-full bg-navy-900 border border-navy-600 text-cipher-300 rounded-2xl px-4 py-2 hover:border-cipher-500"
              >
                Import my private key
              </Link>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-2xl border border-red-500/30 bg-navy-900 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-muted-500 text-xs mb-1 block">Email</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 bg-navy-900 border border-navy-600 rounded-2xl focus:outline-none focus:border-cipher-500"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="text-muted-500 text-xs mb-1 block">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 bg-navy-900 border border-navy-600 rounded-2xl focus:outline-none focus:border-cipher-500"
              placeholder="Your password"
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-cipher-500 hover:bg-cipher-400 disabled:opacity-70 disabled:cursor-not-allowed text-navy-900 font-semibold rounded-2xl px-4 py-2 border border-cipher-400/60 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <span className="inline-block w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
            ) : (
              'Log in'
            )}
          </button>
        </form>

        <div className="mt-4 text-center text-sm text-muted-500">
          New here?{' '}
          <Link to="/register" className="text-cipher-300 hover:underline">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}

