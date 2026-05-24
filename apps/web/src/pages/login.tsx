import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { ShieldCheck, Mail, Lock, AlertCircle, RefreshCw } from 'lucide-react';
import { useLogin } from '@pulsefit/api-client';

export default function Login() {
  const router = useRouter();
  const loginMutation = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [valError, setValError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValError('');

    if (!email || !email.includes('@')) {
      setValError('Please enter a valid email address.');
      return;
    }
    if (password.length < 1) {
      setValError('Password is required.');
      return;
    }

    loginMutation.mutate(
      { email, password },
      {
        onSuccess: () => {
          router.push('/');
        },
        onError: (err: any) => {
          const detail = err.response?.data?.detail ?? 'Invalid login credentials.';
          setValError(detail);
        }
      }
    );
  };

  return (
    <div className="min-h-screen bg-bgPrimary flex flex-col justify-center py-12 sm:px-6 lg:px-8 selection:bg-volt selection:text-bgPrimary">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        
        {/* Brand logo header */}
        <div className="flex items-center justify-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-volt flex items-center justify-center font-bold text-bgPrimary text-xl shadow-[0_0_15px_rgba(204,255,0,0.4)]">
            PF
          </div>
          <span className="text-2xl font-black tracking-tight text-textPrimary">
            PULSE<span className="text-volt">FIT</span>
          </span>
        </div>

        <h2 className="mt-6 text-center text-3xl font-extrabold text-textPrimary tracking-tight">
          Owner Operations Access
        </h2>
        <p className="mt-2 text-center text-sm text-textSecondary">
          Secure central SaaS hub to manage gym business, schedules & biometrics
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        
        {/* Login elevated surface container */}
        <div className="bg-bgSecondary/60 border border-default p-8 rounded-xl shadow-2xl backdrop-blur-md">
          
          <form className="space-y-6" onSubmit={handleSubmit}>
            
            {/* Validation errors banner */}
            {valError && (
              <div className="p-4 bg-danger/10 border border-danger/20 rounded-lg flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-danger shrink-0 mt-0.5" />
                <span className="text-sm text-textPrimary leading-normal">{valError}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-textSecondary mb-2">
                Administrative Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-textMuted">
                  <Mail className="h-5 w-5" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@pulsefit.com"
                  className="block w-full bg-bgPrimary border border-default rounded-lg pl-10 pr-3 py-2.5 text-sm text-textPrimary placeholder:text-textMuted focus:outline-none focus:border-volt/50 focus:ring-1 focus:ring-volt/30 transition-all duration-200"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-textSecondary mb-2">
                Operational Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-textMuted">
                  <Lock className="h-5 w-5" />
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="block w-full bg-bgPrimary border border-default rounded-lg pl-10 pr-3 py-2.5 text-sm text-textPrimary placeholder:text-textMuted focus:outline-none focus:border-volt/50 focus:ring-1 focus:ring-volt/30 transition-all duration-200"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loginMutation.isPending}
                className="w-full bg-volt hover:bg-volt/95 text-bgPrimary font-bold py-3 px-4 rounded-lg text-sm tracking-wide transition-all duration-300 shadow-[0_0_15px_rgba(204,255,0,0.15)] flex items-center justify-center gap-2 hover:scale-[1.01] disabled:opacity-50 disabled:hover:scale-100"
              >
                {loginMutation.isPending ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-5 w-5" />
                    <span>Authorize Dashboard Access</span>
                  </>
                )}
              </button>
            </div>

          </form>

          {/* Quick seeded login fallback instruction helper */}
          <div className="mt-8 pt-6 border-t border-subtle text-center">
            <span className="text-xs text-textSecondary">
              Seeded Gym Admin: <code className="bg-bgPrimary border border-default px-1.5 py-0.5 rounded text-volt font-mono select-all">admin@pulsefit.com</code> / <code className="bg-bgPrimary border border-default px-1.5 py-0.5 rounded text-volt font-mono select-all">admin123</code>
            </span>
          </div>

        </div>
      </div>
    </div>
  );
}
