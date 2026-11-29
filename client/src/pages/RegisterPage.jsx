import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, User, Mail, Lock, ArrowRight } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../utils/formatters';

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await register(form);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Unable to create account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join CodeTogether to collaborate in real-time coding rooms."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg bg-[#F85149]/10 border border-[#F85149]/30 px-3.5 py-2.5 text-xs text-[#FF7B72]">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="reg-name" className="block text-xs font-medium text-[#C9D1D9]">
            Full name
          </label>
          <div className="relative">
            <User className="h-4 w-4 text-[#6E7681] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Ada Lovelace"
              className="w-full rounded-lg bg-[#0B0F17] border border-[#2A344B] pl-9 pr-3.5 py-2.5 text-sm text-[#E6EDF3] placeholder-[#6E7681] focus:outline-none focus:border-[#2F81F7] transition-colors"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-email" className="block text-xs font-medium text-[#C9D1D9]">
            Email address
          </label>
          <div className="relative">
            <Mail className="h-4 w-4 text-[#6E7681] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              placeholder="ada@example.com"
              className="w-full rounded-lg bg-[#0B0F17] border border-[#2A344B] pl-9 pr-3.5 py-2.5 text-sm text-[#E6EDF3] placeholder-[#6E7681] focus:outline-none focus:border-[#2F81F7] transition-colors"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-password" className="block text-xs font-medium text-[#C9D1D9]">
            Password
          </label>
          <div className="relative">
            <Lock className="h-4 w-4 text-[#6E7681] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
              placeholder="Minimum 6 characters"
              className="w-full rounded-lg bg-[#0B0F17] border border-[#2A344B] pl-9 pr-3.5 py-2.5 text-sm text-[#E6EDF3] placeholder-[#6E7681] focus:outline-none focus:border-[#2F81F7] transition-colors"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-[#238636] hover:bg-[#2EA043] disabled:opacity-60 text-white font-medium text-sm py-2.5 transition-colors cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[#8B949E]">
        Already have an account?{' '}
        <Link
          to="/login"
          state={location.state}
          className="text-[#2F81F7] hover:text-[#58A6FF] font-medium"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

