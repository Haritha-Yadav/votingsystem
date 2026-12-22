import { useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import type { AuthUser, RoutePath } from '../lib/types';
import { ApiError, apiFetch } from '../lib/api';

interface AuthSuccessProps {
  token: string;
  user: AuthUser;
}

interface RegisterPageProps {
  onAuthSuccess: (data: AuthSuccessProps, redirect: RoutePath) => void;
  onNavigate: (route: RoutePath) => void;
}

export function RegisterPage({ onAuthSuccess, onNavigate }: RegisterPageProps) {
  const [name, setName] = useState('');
  const [voterId, setVoterId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter them.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, voterId, email, password }),
      });
      onAuthSuccess(res, '/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-12 sm:py-16">
      <div className="mb-8 space-y-2">
        <p className="text-xs font-medium text-cyan-300">Voter Enrollment</p>
        <h1 className="font-display text-3xl font-bold text-white tracking-tight">
          Register as a voter
        </h1>
        <p className="text-sm text-slate-300">
          Each Voter ID and email address may only be registered once to enforce one-person-one-vote integrity.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-6 sm:p-8 rounded-xl bg-[#0B1325] border border-[#1E2D4A] space-y-5"
      >
        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300 mb-1.5">
            Full Name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rohan Deshmukh"
            className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
          />
        </div>

        <div>
          <label htmlFor="reg-voter-id" className="block text-xs font-medium text-slate-300 mb-1.5">
            Voter ID
          </label>
          <input
            id="reg-voter-id"
            type="text"
            required
            value={voterId}
            onChange={(e) => setVoterId(e.target.value.toUpperCase())}
            placeholder="e.g. VTR-2026-104"
            className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
          />
          <p className="mt-1 text-xs text-slate-400">Letters, numbers, and hyphens only.</p>
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300 mb-1.5">
            Email Address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@university.edu"
            className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters"
              className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-300 mb-1.5">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-lg transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>{submitting ? 'Registering Voter...' : 'Create Voter Account'}</span>
        </button>

        <div className="pt-3 border-t border-[#1E2D4A] text-center text-xs text-slate-400">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="text-cyan-300 hover:text-cyan-200 font-medium"
          >
            Log in to vote
          </button>
        </div>
      </form>
    </div>
  );
}

interface LoginPageProps {
  mode: 'voter' | 'admin';
  onAuthSuccess: (data: AuthSuccessProps, redirect: RoutePath) => void;
  onNavigate: (route: RoutePath) => void;
}

export function LoginPage({ mode, onAuthSuccess, onNavigate }: LoginPageProps) {
  const isAdmin = mode === 'admin';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = isAdmin ? '/api/auth/admin/login' : '/api/auth/login';
      const res = await apiFetch<{ token: string; user: AuthUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });

      const target: RoutePath = res.user.role === 'admin' ? '/admin' : '/dashboard';
      onAuthSuccess(res, target);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setIdentifier(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-12 sm:py-16">
      <div className="mb-8 space-y-2">
        <p className={`text-xs font-medium ${isAdmin ? 'text-purple-300' : 'text-cyan-300'}`}>
          {isAdmin ? 'Election Administration' : 'Authenticated Voting Access'}
        </p>
        <h1 className="font-display text-3xl font-bold text-white tracking-tight">
          {isAdmin ? 'Administrator Login' : 'Voter Login'}
        </h1>
        <p className="text-sm text-slate-300">
          {isAdmin
            ? 'Manage elections, add candidates, monitor turnout, close voting, and inspect blockchain integrity.'
            : 'Sign in with your registered email address or Voter ID to access your ballot.'}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-6 sm:p-8 rounded-xl bg-[#0B1325] border border-[#1E2D4A] space-y-5"
      >
        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="login-id" className="block text-xs font-medium text-slate-300 mb-1.5">
            {isAdmin ? 'Administrator Email or ID' : 'Email Address or Voter ID'}
          </label>
          <input
            id="login-id"
            type="text"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={isAdmin ? 'admin@civicchain.edu' : 'voter1@civicchain.edu or VTR-2026-001'}
            className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-xs font-medium text-slate-300 mb-1.5">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 ${
            isAdmin
              ? 'bg-purple-500 hover:bg-purple-400 text-white'
              : 'bg-cyan-400 hover:bg-cyan-300 text-[#060B18]'
          }`}
        >
          {isAdmin ? <ShieldCheck className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
          <span>{submitting ? 'Signing In...' : isAdmin ? 'Sign In as Administrator' : 'Sign In as Voter'}</span>
        </button>

        {/* Academic Demo Quick-Fill Helper */}
        <div className="pt-4 border-t border-[#1E2D4A] space-y-2.5">
          <p className="text-xs font-medium text-slate-400">
            Demo credentials (academic evaluation)
          </p>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => fillDemo('admin@civicchain.edu', 'Admin@1234')}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#060B18] hover:bg-[#131F3A] border border-[#1E2D4A] text-left transition-colors"
            >
              <div>
                <p className="text-xs font-medium text-white">Administrator</p>
                <p className="text-xs font-mono text-slate-400">admin@civicchain.edu · Admin@1234</p>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-purple-300 shrink-0" />
            </button>
          ) : (
            <div className="grid sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('voter1@civicchain.edu', 'Voter@1234')}
                className="flex flex-col gap-0.5 px-3 py-2.5 rounded-lg bg-[#060B18] hover:bg-[#131F3A] border border-[#1E2D4A] text-left transition-colors"
              >
                <span className="text-xs font-medium text-white">Voter 1 (Aarav)</span>
                <span className="text-xs font-mono text-slate-400">voter1@civicchain.edu</span>
                <span className="text-xs font-mono text-cyan-300/80">Voter@1234</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('voter2@civicchain.edu', 'Voter@1234')}
                className="flex flex-col gap-0.5 px-3 py-2.5 rounded-lg bg-[#060B18] hover:bg-[#131F3A] border border-[#1E2D4A] text-left transition-colors"
              >
                <span className="text-xs font-medium text-white">Voter 2 (Maya)</span>
                <span className="text-xs font-mono text-slate-400">voter2@civicchain.edu</span>
                <span className="text-xs font-mono text-cyan-300/80">Voter@1234</span>
              </button>
            </div>
          )}
        </div>

        <div className="pt-2 text-center text-xs text-slate-400 flex flex-wrap items-center justify-center gap-4">
          {isAdmin ? (
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="text-cyan-300 hover:text-cyan-200 font-medium"
            >
              Switch to Voter Login
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="text-cyan-300 hover:text-cyan-200 font-medium"
              >
                New voter? Register here
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('/admin/login')}
                className="text-purple-300 hover:text-purple-200 font-medium"
              >
                Admin Portal
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
