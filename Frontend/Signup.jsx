import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthShell from '../components/AuthShell.jsx';
import Field from '../components/Field.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { EMAIL_RE } from '../lib/api.js';

export default function Signup() {
  const { signup } = useAuth();
  const location = useLocation();

  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const longEnough = form.password.length >= 8;

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    const errs = {};
    const name = form.name.trim();
    if (name.length < 2) errs.name = 'Enter your name (at least 2 characters).';
    if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid email address.';
    if (!longEnough) errs.password = 'Password must be at least 8 characters.';
    if (form.confirm !== form.password) errs.confirm = 'Passwords do not match.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setServerError('');
    setSubmitting(true);
    try {
      // The server always creates a normal "user" account; the role is never sent from here.
      await signup(name, form.email.trim(), form.password);
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Sign up to save your cart and track your orders."
      footer={<>Already have an account? <Link to="/login" state={location.state} className="font-bold text-ink underline">Log in</Link></>}
    >
      {serverError && (
        <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{serverError}</p>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Full name" name="name" autoComplete="name"
               value={form.name} onChange={onChange} error={errors.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email"
               value={form.email} onChange={onChange} error={errors.email} placeholder="you@example.com" />
        <Field label="Password" name="password" type="password" autoComplete="new-password"
               value={form.password} onChange={onChange} error={errors.password}
               hint={
                 <span className={longEnough ? 'text-green-700' : ''}>
                   {longEnough ? '✓' : '•'} At least 8 characters
                 </span>
               } />
        <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password"
               value={form.confirm} onChange={onChange} error={errors.confirm} />
        <button type="submit" disabled={submitting}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60">
          {submitting ? <><Spinner /> Creating account…</> : 'Sign up'}
        </button>
      </form>
    </AuthShell>
  );
}
