import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, X } from 'lucide-react';
import { CONTACT_INFO } from '../../data/mockData';
import { cloudAuth } from '../../services/cloudflareSync';

async function hashLocalPassword(password) {
  if (window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(String(password || ''));
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(String(password || ''));
}

export default function AuthModal({
  initialRole,
  initialMode = 'login',
  contextMessage = '',
  users,
  setUsers,
  onSuccess,
  onClose,
  showToast,
  isCloudSync,
  onOpenLegal,
}) {
  const [role, setRole] = useState(initialRole || 'student');
  const [mode, setMode] = useState(initialRole === 'admin' ? 'login' : initialMode || 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [college, setCollege] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setDpdpConsent(false);
    setShowPassword(false);
    if (nextRole === 'admin') {
      setMode('login');
      setEmail('');
      setPassword('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === 'reset') {
      showToast(
        `Password reset assistance is handled via ${CONTACT_INFO.email} or ${CONTACT_INFO.phoneDisplay}.`
      );
      setMode('login');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;

    setSubmitting(true);
    try {
      if (isCloudSync) {
        if (mode === 'signup' && role !== 'admin') {
          if (phone.replace(/\D/g, '').length < 10) {
            showToast('Enter a valid 10-digit Indian mobile number.', 'error');
            setSubmitting(false);
            return;
          }
          if (!dpdpConsent) {
            showToast('Please tick the DPDP Act privacy consent checkbox to create an account.', 'error');
            setSubmitting(false);
            return;
          }
          const res = await cloudAuth({
            action: 'register',
            name,
            email: normalizedEmail,
            phone,
            password,
            role,
            college,
            dpdpConsent: true,
            dpdpConsentAt: new Date().toISOString(),
          });
          setUsers((prev) => [res.user, ...prev.filter((u) => u.id !== res.user.id)]);
          onSuccess(res.user);
          return;
        }

        const res = await cloudAuth({
          action: 'login',
          email: normalizedEmail,
          password,
          role,
        });
        setUsers((prev) => {
          const exists = prev.some((u) => u.id === res.user.id);
          return exists
            ? prev.map((u) => (u.id === res.user.id ? res.user : u))
            : [res.user, ...prev];
        });
        onSuccess(res.user);
        return;
      }

      // Local persistence fallback when running locally before Cloudflare D1 is attached
      const passwordHash = await hashLocalPassword(password);

      if (role === 'admin') {
        const localPasskey = String(import.meta.env.VITE_LOCAL_ADMIN_PASSKEY || '').trim();
        if (!localPasskey) {
          showToast(
            'Admin authentication requires Cloudflare server verification (or VITE_LOCAL_ADMIN_PASSKEY in .env.local for offline dev).',
            'error'
          );
          setSubmitting(false);
          return;
        }
        const expectedHash = await hashLocalPassword(localPasskey);
        if (
          normalizedEmail !== CONTACT_INFO.email.toLowerCase() ||
          passwordHash !== expectedHash
        ) {
          showToast('Invalid admin email or passkey.', 'error');
          setSubmitting(false);
          return;
        }
        const existingAdmin = users.find((u) => u.role === 'admin');
        const adminAccount = existingAdmin
          ? {
              ...existingAdmin,
              email: CONTACT_INFO.email,
              phone: CONTACT_INFO.phoneDisplay,
              passwordHash: expectedHash,
              phoneVerified: true,
              verificationStatus: 'Verified',
            }
          : {
              id: 'admin-primary',
              name: 'WheresMyHostel Admin',
              email: CONTACT_INFO.email,
              phone: CONTACT_INFO.phoneDisplay,
              role: 'admin',
              passwordHash: expectedHash,
              phoneVerified: true,
              verificationStatus: 'Verified',
            };
        setUsers((prev) => [adminAccount, ...prev.filter((u) => u.role !== 'admin')]);
        onSuccess(adminAccount);
        return;
      }

      if (mode === 'login') {
        const matched = users.find(
          (u) => u.role === role && u.email.toLowerCase() === normalizedEmail
        );
        if (!matched) {
          showToast('No account found with this email for the selected role. Please sign up first.', 'error');
          setSubmitting(false);
          return;
        }
        if (matched.passwordHash && matched.passwordHash !== passwordHash) {
          showToast('Incorrect password. Please try again.', 'error');
          setSubmitting(false);
          return;
        }
        onSuccess(matched);
        return;
      }

      // Local signup
      if (phone.replace(/\D/g, '').length < 10) {
        showToast('Enter a valid 10-digit Indian mobile number.', 'error');
        setSubmitting(false);
        return;
      }
      if (!dpdpConsent) {
        showToast('Please tick the DPDP Act privacy consent checkbox to create an account.', 'error');
        setSubmitting(false);
        return;
      }
      if (password.length < 6) {
        showToast('Password must be at least 6 characters.', 'error');
        setSubmitting(false);
        return;
      }
      const duplicate = users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (duplicate) {
        showToast('An account with this email already exists. Please Sign In.', 'error');
        setSubmitting(false);
        return;
      }

      const newUser = {
        id: `${role}-${Date.now()}`,
        name: name.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        whatsapp: phone.trim(),
        college: college.trim(),
        role,
        passwordHash,
        phoneVerified: true,
        verificationStatus: role === 'owner' ? 'Pending' : 'Active',
        favorites: [],
        documents: {},
        dpdpConsent: true,
        dpdpConsentAt: new Date().toISOString(),
        createdAt: new Date().toISOString().split('T')[0],
      };
      setUsers((prev) => [newUser, ...prev]);
      onSuccess(newUser);
    } catch (err) {
      showToast(err.message || 'Authentication failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-elevated my-auto">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              {role === 'admin'
                ? 'Admin Portal Authentication'
                : mode === 'login'
                ? 'Sign In to WheresMyHostel'
                : mode === 'signup'
                ? 'Create Account'
                : 'Account Recovery'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{CONTACT_INFO.domain}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {initialRole !== 'admin' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl">
              {[
                { id: 'student', label: 'Student' },
                { id: 'owner', label: 'Hostel Owner' },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleRoleSwitch(r.id)}
                  className={`py-2 rounded-xl text-xs font-bold transition ${
                    role === r.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-emerald-50/70 border border-emerald-200/80 p-1 rounded-2xl">
              {[
                { id: 'login', label: 'Sign In' },
                { id: 'signup', label: 'Create Free Account' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMode(m.id);
                    setDpdpConsent(false);
                    setShowPassword(false);
                  }}
                  className={`py-1.5 rounded-xl text-xs font-bold transition ${
                    mode === m.id
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-emerald-900 hover:bg-white/70'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {contextMessage && role !== 'admin' && (
          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-950 font-medium leading-relaxed">
            {contextMessage}
          </div>
        )}

        {role === 'owner' && mode === 'signup' && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              After signup, upload your <strong>Residence Certificate (Photo + PDF)</strong> for
              temporary verification and any <strong>1 Gov ID in PDF</strong>.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && role !== 'admin' && (
            <div>
              <label className="text-xs text-slate-700 font-semibold">Full Name *</label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="text-xs text-slate-700 font-semibold">Email Address *</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={role === 'admin' ? 'Enter admin email' : 'you@gmail.com'}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
            />
          </div>

          {mode === 'signup' && role !== 'admin' && (
            <>
              <div>
                <label className="text-xs text-slate-700 font-semibold">Mobile Number *</label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 XXXXX XXXXX"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              {role === 'student' && (
                <div>
                  <label className="text-xs text-slate-700 font-semibold">
                    College / Coaching Name
                  </label>
                  <input
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="e.g. Delhi University / Allen / IIT"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
                  />
                </div>
              )}
            </>
          )}

          {mode !== 'reset' && (
            <div>
              <label htmlFor="auth-password-input" className="text-xs text-slate-700 font-semibold">
                {role === 'admin' ? 'Admin Passkey *' : 'Password *'}
              </label>
              <div className="relative mt-1">
                <input
                  id="auth-password-input"
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    role === 'admin'
                      ? 'off'
                      : mode === 'signup'
                      ? 'new-password'
                      : 'current-password'
                  }
                  placeholder="••••••••"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 focus:outline-none focus:text-emerald-600 transition"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          )}

          {mode === 'signup' && role !== 'admin' && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-[11px] text-slate-600">
              <div className="font-bold text-slate-800">DPDP Act 2023 Notice & Consent</div>
              <p className="leading-relaxed">
                We collect your name, email, mobile number{role === 'student' ? ', and college' : ''} solely to create your{' '}
                {role === 'owner' ? 'Owner KYC & listing' : 'Student hostel discovery'} account. You
                can export, correct, or erase your data anytime.
              </p>
              <label className="flex items-start gap-2 text-slate-700 cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  required
                  checked={dpdpConsent}
                  onChange={(e) => setDpdpConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600"
                />
                <span>
                  I confirm I am 18+ (or have parent/guardian consent) and freely agree to the{' '}
                  {onOpenLegal ? (
                    <button
                      type="button"
                      onClick={onOpenLegal}
                      className="text-emerald-700 font-bold hover:underline"
                    >
                      DPDP Privacy Notice
                    </button>
                  ) : (
                    'DPDP Privacy Notice'
                  )}
                  .
                </span>
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 disabled:opacity-60 text-white font-extrabold text-xs transition shadow-sm"
          >
            {submitting
              ? 'Processing...'
              : role === 'admin'
              ? 'Sign In to Admin Portal'
              : mode === 'login'
              ? `Sign In as ${role === 'owner' ? 'Owner' : 'Student'}`
              : mode === 'signup'
              ? 'Create Account'
              : 'Request Recovery Help'}
          </button>
        </form>

        {role !== 'admin' && (
          <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'signup' : 'login');
                setDpdpConsent(false);
                setShowPassword(false);
              }}
              className="text-emerald-700 hover:underline font-bold"
            >
              {mode === 'login' ? 'New here? Create an account' : 'Already registered? Sign In'}
            </button>
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => setMode('reset')}
                className="hover:text-slate-900 font-medium"
              >
                Forgot password?
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
