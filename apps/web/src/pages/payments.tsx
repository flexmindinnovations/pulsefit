import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { 
  Receipt, 
  CreditCard, 
  Send, 
  AlertCircle, 
  CheckCircle
} from 'lucide-react';
import { 
  usePayments, 
  useMembers, 
  useSubscriptionPlans, 
  useSimulateRazorpayWebhook 
} from '@pulsefit/api-client';
import { formatCurrency, formatDate } from '@pulsefit/utils';
import { i18n, SupportedLocale, isRTL } from '@pulsefit/i18n';

import Sidebar from '@/components/Sidebar';

export default function BillingPayments() {
  const router = useRouter();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [currentLocale, setCurrentLocale] = useState<SupportedLocale>('en');

  // Webhook form states
  const [targetMemberId, setTargetMemberId] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [webhookStatus, setWebhookStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [webhookMessage, setWebhookMessage] = useState('');

  // ── Authentication Route Guard ──
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('pulsefit_access_token');
      if (!token) {
        router.push('/login');
      } else {
        setIsAuthChecking(false);
      }
    }
  }, []);

  // ── Live API Hooks ──
  const { data: paymentsList, refetch: refetchPayments } = usePayments();
  const { data: membersList } = useMembers();
  const { data: plansList } = useSubscriptionPlans();
  const webhookMutation = useSimulateRazorpayWebhook();

  useEffect(() => {
    setCurrentLocale(i18n.language as SupportedLocale);
  }, [i18n.language]);

  const isUrduRtl = isRTL(currentLocale);

  // Sync default options
  useEffect(() => {
    if (membersList && membersList.length > 0 && !targetMemberId) {
      setTargetMemberId(membersList[0].id);
    }
    if (plansList && plansList.length > 0 && !selectedPlanId) {
      setSelectedPlanId(plansList[0].id);
    }
  }, [membersList, plansList]);

  const handleSimulateWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetMemberId || !selectedPlanId) return;

    setWebhookStatus('pending');
    setWebhookMessage('');

    const targetPlan = plansList.find((p: any) => p.id === selectedPlanId);
    const mockRazorpayPaymentId = `pay_mock_${Math.random().toString(36).substring(7)}`;
    const mockRazorpayOrderId = `order_mock_${Math.random().toString(36).substring(7)}`;

    webhookMutation.mutate(
      {
        event: 'order.paid',
        payload: {
          payment: {
            entity: {
              id: mockRazorpayPaymentId,
              amount: (targetPlan.price * 100), // Razorpay operates in paisa
              currency: 'INR',
              status: 'captured',
              order_id: mockRazorpayOrderId,
              method: 'upi',
              notes: {
                member_id: targetMemberId,
                plan_id: selectedPlanId
              }
            }
          }
        }
      },
      {
        onSuccess: () => {
          setWebhookStatus('success');
          setWebhookMessage('Razorpay payment processed successfully! Subscriptions upgraded and GST breaks saved.');
          refetchPayments();
        },
        onError: (err: any) => {
          setWebhookStatus('error');
          setWebhookMessage(err.response?.data?.detail ?? 'Failed to process webhook.');
        }
      }
    );
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-bgPrimary flex items-center justify-center text-textSecondary font-mono text-sm">
        Authenticating Secure Session...
      </div>
    );
  }

  const payments = paymentsList ?? [];
  const members = membersList ?? [];
  const plans = plansList ?? [
    { id: 'p1', name: 'Elite Monthly', price: 1200 },
    { id: 'p2', name: 'Elite Annual', price: 9900 }
  ];

  return (
    <div 
      className={`min-h-screen bg-bgPrimary text-textPrimary flex selection:bg-volt selection:text-bgPrimary ${
        isUrduRtl ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      <Sidebar />

      {/* ── MAIN WORKSPACE ── */}
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-y-auto">
        
        <header className="border-b border-subtle bg-bgSecondary/60 backdrop-blur-md px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Receipt className="h-6 w-6 text-volt" />
            <h1 className="text-xl font-bold text-textPrimary">Billing & Payments</h1>
          </div>
        </header>

        <main className="p-8 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Columns: Live Database Invoices List */}
          <div className="lg:col-span-2 space-y-6">
            <div className={`flex items-center justify-between ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
              <h2 className="text-lg font-bold text-textPrimary">Invoice Log Grid</h2>
              <span className="text-xs bg-bgElevated border border-default px-2.5 py-1 rounded text-textSecondary font-mono uppercase">
                CGST 9% / SGST 9% Broken Down
              </span>
            </div>

            <div className="space-y-4">
              {payments.map((p: any) => (
                <div 
                  key={p.id}
                  className="bg-bgSecondary/60 border border-default rounded-xl p-5 hover:border-volt/30 transition-all duration-300 flex flex-col md:flex-row justify-between gap-4"
                >
                  {/* Left: Invoice details */}
                  <div className="space-y-3 flex-1">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded bg-volt/10 text-volt font-bold flex items-center justify-center text-xs">
                        GST
                      </div>
                      <h4 className="font-bold text-textPrimary text-sm">Receipt ID: {p.id.substring(0, 10)}</h4>
                    </div>

                    <div className="grid grid-cols-3 gap-4 text-xs font-mono text-textSecondary py-2 border-t border-b border-subtle">
                      <div>
                        <span className="text-textMuted uppercase block text-[9px] mb-1">Base subtotal</span>
                        <span>{formatCurrency(p.taxable_subtotal)}</span>
                      </div>
                      <div>
                        <span className="text-textMuted uppercase block text-[9px] mb-1">CGST (9%)</span>
                        <span>{formatCurrency(p.cgst_amount)}</span>
                      </div>
                      <div>
                        <span className="text-textMuted uppercase block text-[9px] mb-1">SGST (9%)</span>
                        <span>{formatCurrency(p.sgst_amount)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-textSecondary font-mono">
                      <span>Method: <strong className="text-textPrimary uppercase">{p.method}</strong></span>
                      <span>Gateway: <strong className="text-textPrimary uppercase">{p.gateway}</strong></span>
                      <span>Date: <strong>{formatDate(p.created_at)}</strong></span>
                    </div>
                  </div>

                  {/* Right: Net Total & Status */}
                  <div className="md:w-36 shrink-0 flex flex-col justify-between items-end">
                    <div className="text-right">
                      <span className="text-[10px] text-textMuted uppercase tracking-wider block">Net Paid</span>
                      <h3 className="text-2xl font-black text-volt font-mono mt-0.5">{formatCurrency(p.amount)}</h3>
                    </div>

                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                      p.status === 'completed' 
                        ? 'bg-success/10 text-success border border-success/20' 
                        : 'bg-danger/10 text-danger border border-danger/20'
                    }`}>
                      <span>{p.status}</span>
                    </span>
                  </div>

                </div>
              ))}

              {payments.length === 0 && (
                <div className="p-12 text-center text-textSecondary bg-bgSecondary/10 flex flex-col items-center justify-center gap-3 rounded-lg border border-default border-dashed">
                  <CreditCard className="h-8 w-8 text-textMuted" />
                  <span className="text-sm">No transaction invoices recorded. Simulate a Razorpay purchase on the right to sync!</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Webhook Simulator Panel */}
          <div className="bg-bgSecondary/40 border border-default rounded-xl p-6 shadow-xl h-fit">
            <h3 className="text-lg font-bold text-textPrimary mb-2 flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-volt" />
              <span>Simulate Webhook Trigger</span>
            </h3>
            <p className="text-xs text-textSecondary mb-6">
              Simulate an asynchronous payment confirmation payload dispatch from Razorpay to verify automated subscription upgrading and GST invoice creations.
            </p>

            <form onSubmit={handleSimulateWebhook} className="space-y-4">
              
              {/* Webhook alert banners */}
              {webhookStatus === 'success' && (
                <div className="p-3 bg-success/10 border border-success/20 rounded-lg text-xs text-textPrimary flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>{webhookMessage}</span>
                </div>
              )}

              {webhookStatus === 'error' && (
                <div className="p-3 bg-danger/10 border border-danger/20 rounded-lg text-xs text-textPrimary flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-danger shrink-0 mt-0.5" />
                  <span>{webhookMessage}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-textSecondary mb-1.5">Target Gym Member *</label>
                <select
                  value={targetMemberId}
                  onChange={(e) => setTargetMemberId(e.target.value)}
                  className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none focus:border-volt/50"
                  required
                >
                  <option value="" disabled>Select Member</option>
                  {members.map((m: any) => (
                    <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-textSecondary mb-1.5">Subscription Pricing Plan *</label>
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none focus:border-volt/50"
                  required
                >
                  <option value="" disabled>Select Plan</option>
                  {plans.map((p: any) => (
                    <option key={p.id} value={p.id}>{p.name} (₹{p.price})</option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={webhookStatus === 'pending'}
                  className="w-full bg-volt hover:bg-volt/95 text-bgPrimary font-bold py-2.5 px-4 rounded-lg text-sm tracking-wide transition-all duration-300 shadow-[0_0_12px_rgba(204,255,0,0.15)] flex items-center justify-center gap-2"
                >
                  <Send className="h-4 w-4" />
                  <span>{webhookStatus === 'pending' ? 'Processing Webhook...' : 'Dispatch Webhook Event'}</span>
                </button>
              </div>

            </form>
          </div>

        </main>
      </div>

    </div>
  );
}
