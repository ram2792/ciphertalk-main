import React, { useContext, useMemo, useState } from 'react';
import { FiLock } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';

import { AuthContext } from '../../context/AuthContext';

function strengthLabel(password) {
  const len = password.length;
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  let score = 0;
  if (len >= 6) score += 1;
  if (len >= 10) score += 1;
  if (len >= 14) score += 1;
  if (hasSpecial) score += 1;

  if (score <= 1) return { label: 'weak', width: 33, color: 'bg-muted-500' };
  if (score <= 3) return { label: 'fair', width: 66, color: 'bg-cipher-400' };
  return { label: 'strong', width: 100, color: 'bg-cipher-500' };
}

export default function Register() {
  const { register } = useContext(AuthContext);
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const strength = useMemo(() => strengthLabel(password), [password]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setIsSubmitting(true);
    const res = await register(username, email, password);
    setIsSubmitting(false);

    if (!res.success) {
      setError(res.error || 'Registration failed');
      return;
    }

    setSuccess(true);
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
        <p className="text-cipher-400 mb-5 text-sm">End-to-end encrypted messaging</p>

        {success && (
          <div className="mb-4 p-3 rounded-2xl border border-cipher-400/50 bg-navy-900 text-cipher-300 text-sm">
            🔑 Encryption keys generated and stored on this device only
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-2xl border border-red-500/30 bg-navy-900 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-muted-500 text-xs mb-1 block">Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 bg-navy-900 border border-navy-600 rounded-2xl focus:outline-none focus:border-cipher-500"
              placeholder="e.g. alice"
              autoComplete="username"
            />
          </div>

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
              placeholder="Create a strong password"
              autoComplete="new-password"
            />
            <div className="mt-2">
              <div className="h-2 rounded-full bg-navy-700 border border-navy-600 overflow-hidden">
                <div className={`h-full ${strength.color}`} style={{ width: `${strength.width}%` }} />
              </div>
              <div className="flex justify-between mt-1 text-xs text-muted-500">
                <span>Weak</span>
                <span className="text-cipher-300 capitalize">{strength.label}</span>
                <span>Strong</span>
              </div>
            </div>
          </div>

          <div>
            <label className="text-muted-500 text-xs mb-1 block">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 bg-navy-900 border border-navy-600 rounded-2xl focus:outline-none focus:border-cipher-500"
              placeholder="Re-enter password"
              autoComplete="new-password"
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
              'Create account'
            )}
          </button>
        </form>

        <div className="mt-4 text-center text-sm text-muted-500">
          Already have an account?{' '}
          <Link to="/login" className="text-cipher-300 hover:underline">
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}

