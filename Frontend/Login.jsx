import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthShell from '../components/AuthShell.jsx';
import Field from '../components/Field.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { EMAIL_RE } from '../lib/api.js';

export default function Login() {
  const { login } = useAuth();
  const location = useLocation();
  const redirected = Boolean(location.state?.from);

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid email address.';
    if (!form.password) errs.password = 'Enter your password.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setServerError('');
    setSubmitting(true);
    try {
      // On success, GuestRoute sees the user and redirects to the page they wanted.
      await login(form.email.trim(), form.password);
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to see your cart and orders."
      footer={<>New to Footloop? <Link to="/signup" state={location.state} className="font-bold text-ink underline">Create an account</Link></>}
    >
      {redirected && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          Please log in to continue.
        </p>
      )}
      {serverError && (
        <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{serverError}</p>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email"
               value={form.email} onChange={onChange} error={errors.email} placeholder="you@example.com" />
        <Field label="Password" name="password" type="password" autoComplete="current-password"
               value={form.password} onChange={onChange} error={errors.password} />
        <button type="submit" disabled={submitting}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60">
          {submitting ? <><Spinner /> Logging in…</> : 'Log in'}
        </button>
      </form>
    </AuthShell>
  );
}
