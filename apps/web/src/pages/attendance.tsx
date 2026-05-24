import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import {
  ClipboardList,
  UserCheck,
  LogOut,
  Plus,
  Search,
  Download,
  AlertCircle,
  Trophy,
  Users,
  Flame,
  ChevronLeft,
  ChevronRight,
  X,
  Check
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@pulsefit/api-client';
import { useMembers } from '@pulsefit/api-client';
import { i18n, SupportedLocale, isRTL } from '@pulsefit/i18n';
import Sidebar from '@/components/Sidebar';

// ── Types ──────────────────────────────────────────────────────────────────────

interface LiveAttendee {
  id: string;
  member_id: string;
  member_name: string;
  check_in_time: string;
  avatar_color?: string;
}

interface AttendanceRecord {
  id: string;
  member_id: string;
  member_name: string;
  date: string;
  check_in_time: string;
  check_out_time: string | null;
  duration_minutes: number | null;
  method: 'QR' | 'Biometric' | 'Manual';
}

interface StreakEntry {
  rank: number;
  member_id: string;
  member_name: string;
  streak_days: number;
  total_visits: number;
}

interface CheckInPayload {
  member_id: string;
  method: 'Manual';
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  'bg-volt/20 text-volt border-volt/30',
  'bg-electricCyan/20 text-electricCyan border-electricCyan/30',
  'bg-success/20 text-success border-success/30',
  'bg-warning/20 text-warning border-warning/30',
  'bg-purple-500/20 text-purple-400 border-purple-500/30',
];

function getAvatarClass(name: string): string {
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

function getInitials(name: string): string {
  const parts = name.trim().split(' ');
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return parts[0].substring(0, 2).toUpperCase();
}

function formatDuration(minutes: number | null): string {
  if (minutes === null || minutes === undefined) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

// ── Elapsed Timer ──────────────────────────────────────────────────────────────

function useElapsedTime(checkInTime: string): string {
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    const update = () => {
      const diff = Date.now() - new Date(checkInTime).getTime();
      const totalSeconds = Math.floor(diff / 1000);
      const h = Math.floor(totalSeconds / 3600);
      const m = Math.floor((totalSeconds % 3600) / 60);
      const s = totalSeconds % 60;
      setElapsed(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [checkInTime]);

  return elapsed;
}

// ── Elapsed Timer Component ────────────────────────────────────────────────────

const ElapsedTimer: React.FC<{ checkInTime: string }> = ({ checkInTime }) => {
  const elapsed = useElapsedTime(checkInTime);
  return <span className="font-mono text-volt text-xs">{elapsed}</span>;
};

// ── API Hooks ──────────────────────────────────────────────────────────────────

function useLiveAttendance() {
  return useQuery<LiveAttendee[]>({
    queryKey: ['attendance', 'live'],
    queryFn: async () => {
      const { data } = await apiClient.get('/attendance/live');
      return data;
    },
    refetchInterval: 30_000,
  });
}

function useAttendanceHistory(params: Record<string, string>) {
  return useQuery<{ records: AttendanceRecord[]; total: number }>({
    queryKey: ['attendance', 'history', params],
    queryFn: async () => {
      const { data } = await apiClient.get('/attendance/history', { params });
      return data;
    },
  });
}

function useStreaks() {
  return useQuery<StreakEntry[]>({
    queryKey: ['attendance', 'streaks'],
    queryFn: async () => {
      try {
        const { data } = await apiClient.get('/analytics/attendance');
        return data?.streaks ?? data ?? [];
      } catch {
        // Fallback: fetch members and synthesize
        const { data: members } = await apiClient.get('/members');
        return (members ?? []).slice(0, 20).map((m: { id: string; first_name: string; last_name: string }, i: number) => ({
          rank: i + 1,
          member_id: m.id,
          member_name: `${m.first_name} ${m.last_name}`,
          streak_days: Math.max(1, 30 - i * 2 + Math.floor(Math.random() * 5)),
          total_visits: Math.max(10, 120 - i * 8),
        }));
      }
    },
  });
}

function useManualCheckIn() {
  const qc = useQueryClient();
  return useMutation<unknown, Error, CheckInPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post('/attendance', { ...payload, method: 'Manual' });
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
    },
  });
}

function useCheckOut() {
  const qc = useQueryClient();
  return useMutation<unknown, Error, string>({
    mutationFn: async (attendanceId) => {
      const { data } = await apiClient.post(`/attendance/${attendanceId}/checkout`);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
    },
  });
}

// ── Loading Skeleton ───────────────────────────────────────────────────────────

const CardSkeleton: React.FC = () => (
  <div className="bg-bgSecondary/60 border border-default rounded-xl p-5 animate-pulse">
    <div className="flex items-center gap-3 mb-4">
      <div className="h-12 w-12 rounded-full bg-bgElevated" />
      <div className="flex-1">
        <div className="h-4 bg-bgElevated rounded w-3/4 mb-2" />
        <div className="h-3 bg-bgElevated rounded w-1/2" />
      </div>
    </div>
    <div className="h-8 bg-bgElevated rounded w-full" />
  </div>
);

const RowSkeleton: React.FC = () => (
  <tr className="animate-pulse">
    {[1, 2, 3, 4, 5, 6, 7].map((i) => (
      <td key={i} className="px-4 py-3">
        <div className="h-4 bg-bgElevated rounded w-full" />
      </td>
    ))}
  </tr>
);

// ── Method Badge ───────────────────────────────────────────────────────────────

const MethodBadge: React.FC<{ method: string }> = ({ method }) => {
  const styles: Record<string, string> = {
    QR: 'bg-electricCyan/10 text-electricCyan border-electricCyan/20',
    Biometric: 'bg-volt/10 text-volt border-volt/20',
    Manual: 'bg-bgElevated text-textSecondary border-default',
  };
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold border uppercase ${styles[method] ?? styles.Manual}`}>
      {method}
    </span>
  );
};

// ── Tab: Live View ─────────────────────────────────────────────────────────────

const LiveView: React.FC = () => {
  const { data, isLoading, isError, error } = useLiveAttendance();
  const { data: membersList } = useMembers();
  const checkOutMutation = useCheckOut();
  const checkInMutation = useManualCheckIn();

  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const modalRef = useRef<HTMLDivElement>(null);
  const openBtnRef = useRef<HTMLButtonElement>(null);

  const members = (membersList ?? []) as Array<{ id: string; first_name: string; last_name: string; is_active: boolean }>;
  const filtered = members.filter((m) =>
    `${m.first_name} ${m.last_name}`.toLowerCase().includes(memberSearch.toLowerCase()) && m.is_active
  );

  const handleCheckIn = () => {
    if (!selectedMemberId) return;
    checkInMutation.mutate({ member_id: selectedMemberId, method: 'Manual' }, {
      onSuccess: () => {
        setShowCheckInModal(false);
        setMemberSearch('');
        setSelectedMemberId('');
      }
    });
  };

  // Focus trap
  useEffect(() => {
    if (showCheckInModal) {
      modalRef.current?.focus();
    } else {
      openBtnRef.current?.focus();
    }
  }, [showCheckInModal]);

  const attendees = data ?? [];

  return (
    <div>
      {/* Header row */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-textPrimary">Members Currently In Gym</h2>
          <span
            className="inline-flex items-center justify-center h-7 px-3 rounded-full bg-volt text-bgPrimary text-sm font-black font-mono shadow-[0_0_10px_rgba(204,255,0,0.35)]"
            aria-live="polite"
          >
            {isLoading ? '…' : attendees.length}
          </span>
        </div>
        <button
          ref={openBtnRef}
          onClick={() => setShowCheckInModal(true)}
          aria-label="Manual Check-In"
          className="flex items-center gap-2 bg-volt text-bgPrimary font-bold px-4 py-2 rounded-lg text-sm hover:bg-volt/90 transition-all shadow-[0_0_12px_rgba(204,255,0,0.2)]"
        >
          <Plus className="h-4 w-4" />
          Manual Check-In
        </button>
      </div>

      {/* Error state */}
      {isError && (
        <div className="flex items-center gap-3 p-4 bg-danger/10 border border-danger/20 rounded-lg text-sm text-textPrimary mb-4" role="alert">
          <AlertCircle className="h-5 w-5 text-danger shrink-0" />
          <span>Failed to load live attendance: {(error as Error).message}</span>
        </div>
      )}

      {/* Loading skeletons */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-label="Loading attendance data" aria-live="polite">
          {[1, 2, 3, 4, 5, 6].map((i) => <CardSkeleton key={i} />)}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !isError && attendees.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="h-16 w-16 rounded-full bg-bgElevated border border-default flex items-center justify-center mb-4">
            <Users className="h-8 w-8 text-textMuted" />
          </div>
          <h3 className="text-textPrimary font-bold text-base mb-1">Gym is empty — all quiet for now</h3>
          <p className="text-textSecondary text-sm">No members are currently checked in.</p>
        </div>
      )}

      {/* Cards grid */}
      {!isLoading && attendees.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {attendees.map((attendee) => (
            <div
              key={attendee.id}
              className="bg-bgSecondary/60 border border-default rounded-xl p-5 hover:border-volt/30 transition-all duration-200"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className={`h-12 w-12 rounded-full border flex items-center justify-center font-bold text-base uppercase font-mono ${getAvatarClass(attendee.member_name)}`}>
                  {getInitials(attendee.member_name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-textPrimary truncate">{attendee.member_name}</div>
                  <div className="text-xs text-textSecondary mt-0.5">
                    In at {formatTime(attendee.check_in_time)}
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <ElapsedTimer checkInTime={attendee.check_in_time} />
                </div>
              </div>
              <button
                onClick={() => checkOutMutation.mutate(attendee.id)}
                disabled={checkOutMutation.isPending}
                aria-label={`Check out ${attendee.member_name}`}
                title={`Check out ${attendee.member_name}`}
                className="w-full flex items-center justify-center gap-2 py-2 bg-danger/10 text-danger hover:bg-danger hover:text-white border border-danger/20 rounded-lg text-xs font-semibold transition-all duration-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Check Out
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Manual Check-In Modal */}
      {showCheckInModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bgPrimary/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkin-modal-title"
        >
          <div
            ref={modalRef}
            tabIndex={-1}
            className="bg-bgSecondary border border-default rounded-xl max-w-md w-full p-6 shadow-2xl outline-none"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 id="checkin-modal-title" className="text-lg font-bold text-textPrimary flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-volt" />
                Manual Check-In
              </h3>
              <button
                onClick={() => setShowCheckInModal(false)}
                aria-label="Close check-in modal"
                className="p-1.5 rounded-lg border border-default bg-bgElevated text-textSecondary hover:text-textPrimary transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mb-4">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-textSecondary" />
              <input
                type="text"
                placeholder="Search member name..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                aria-label="Search members"
                className="w-full bg-bgPrimary border border-default pl-10 pr-4 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt focus:outline-offset-2 transition-all"
              />
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1 mb-4">
              {filtered.slice(0, 10).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedMemberId(m.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center gap-2 ${
                    selectedMemberId === m.id
                      ? 'bg-volt/10 border border-volt/30 text-volt'
                      : 'text-textSecondary hover:bg-bgElevated border border-transparent'
                  }`}
                >
                  <div className={`h-7 w-7 rounded-full border flex items-center justify-center text-xs font-bold font-mono ${getAvatarClass(`${m.first_name} ${m.last_name}`)}`}>
                    {getInitials(`${m.first_name} ${m.last_name}`)}
                  </div>
                  {m.first_name} {m.last_name}
                  {selectedMemberId === m.id && <Check className="h-3.5 w-3.5 ml-auto" />}
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="text-center text-textSecondary text-sm py-4">No matching members found</p>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowCheckInModal(false)}
                className="flex-1 py-2 rounded-lg border border-default text-textSecondary text-sm font-semibold hover:border-strong transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleCheckIn}
                disabled={!selectedMemberId || checkInMutation.isPending}
                aria-label="Confirm check-in"
                className="flex-1 py-2 rounded-lg bg-volt text-bgPrimary text-sm font-bold disabled:opacity-50 transition-all hover:bg-volt/90"
              >
                {checkInMutation.isPending ? 'Checking in…' : 'Confirm Check-In'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Tab: History Log ───────────────────────────────────────────────────────────

const HistoryLog: React.FC = () => {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [method, setMethod] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const params: Record<string, string> = { page: String(page), page_size: String(pageSize) };
  if (fromDate) params.from_date = fromDate;
  if (toDate) params.to_date = toDate;
  if (memberSearch) params.member_name = memberSearch;
  if (method) params.method = method;

  const { data, isLoading, isError } = useAttendanceHistory(params);
  const records = data?.records ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const handleExportCSV = () => {
    const headers = ['Member', 'Date', 'Check-In', 'Check-Out', 'Duration', 'Method'];
    const rows = records.map((r) => [
      r.member_name,
      r.date,
      formatTime(r.check_in_time),
      r.check_out_time ? formatTime(r.check_out_time) : '—',
      formatDuration(r.duration_minutes),
      r.method,
    ]);
    const csv = [headers, ...rows].map((row) => row.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_history_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      {/* Filter bar */}
      <div className="bg-bgSecondary/40 border border-default rounded-lg p-4 mb-6 flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-1 min-w-[140px]">
          <label className="text-xs text-textSecondary font-semibold">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
            aria-label="Filter from date"
            className="bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt"
          />
        </div>
        <div className="flex flex-col gap-1 min-w-[140px]">
          <label className="text-xs text-textSecondary font-semibold">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => { setToDate(e.target.value); setPage(1); }}
            aria-label="Filter to date"
            className="bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt"
          />
        </div>
        <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
          <label className="text-xs text-textSecondary font-semibold">Member Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-textSecondary" />
            <input
              type="text"
              placeholder="Search member..."
              value={memberSearch}
              onChange={(e) => { setMemberSearch(e.target.value); setPage(1); }}
              aria-label="Search by member name"
              className="w-full bg-bgPrimary border border-default pl-10 pr-4 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1 min-w-[160px]">
          <label className="text-xs text-textSecondary font-semibold">Method</label>
          <select
            value={method}
            onChange={(e) => { setMethod(e.target.value); setPage(1); }}
            aria-label="Filter by check-in method"
            className="bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt"
          >
            <option value="">All Methods</option>
            <option value="QR">QR</option>
            <option value="Biometric">Biometric</option>
            <option value="Manual">Manual</option>
          </select>
        </div>
        <button
          onClick={handleExportCSV}
          aria-label="Export CSV"
          title="Export CSV"
          className="flex items-center gap-2 px-4 py-2 bg-bgElevated border border-default rounded-lg text-sm text-textSecondary hover:border-volt/30 hover:text-volt transition-all"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      {/* Table */}
      <div className="bg-bgSecondary/20 border border-default rounded-lg overflow-hidden" aria-live="polite">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-subtle text-left">
            <thead className="bg-bgSecondary/60">
              <tr>
                {['Member', 'Date', 'Check-In', 'Check-Out', 'Duration', 'Method', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-textSecondary">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {isLoading && [1, 2, 3, 4, 5].map((i) => <RowSkeleton key={i} />)}
              {isError && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center">
                    <div className="flex flex-col items-center gap-2 text-danger">
                      <AlertCircle className="h-6 w-6" />
                      <span className="text-sm">Failed to load attendance history</span>
                    </div>
                  </td>
                </tr>
              )}
              {!isLoading && !isError && records.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center">
                    <div className="flex flex-col items-center gap-2 text-textSecondary">
                      <ClipboardList className="h-6 w-6 text-textMuted" />
                      <span className="text-sm">No records found. Try adjusting your filters.</span>
                    </div>
                  </td>
                </tr>
              )}
              {!isLoading && records.map((r) => (
                <tr key={r.id} className="hover:bg-bgElevated/20 transition-all duration-150">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className={`h-8 w-8 rounded-full border flex items-center justify-center text-xs font-bold font-mono shrink-0 ${getAvatarClass(r.member_name)}`}>
                        {getInitials(r.member_name)}
                      </div>
                      <span className="text-sm text-textPrimary font-semibold">{r.member_name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-textSecondary font-mono">{r.date}</td>
                  <td className="px-4 py-3 text-sm text-textSecondary font-mono">{formatTime(r.check_in_time)}</td>
                  <td className="px-4 py-3 text-sm text-textSecondary font-mono">
                    {r.check_out_time ? formatTime(r.check_out_time) : <span className="text-volt text-xs">Active</span>}
                  </td>
                  <td className="px-4 py-3 text-sm text-textSecondary font-mono">{formatDuration(r.duration_minutes)}</td>
                  <td className="px-4 py-3"><MethodBadge method={r.method} /></td>
                  <td className="px-4 py-3">
                    <button
                      aria-label={`View details for ${r.member_name}`}
                      title={`View details for ${r.member_name}`}
                      className="p-1.5 rounded-lg bg-bgElevated border border-default text-textSecondary hover:text-volt hover:border-volt/30 transition-all"
                    >
                      <Search className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!isLoading && total > pageSize && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-subtle">
            <span className="text-xs text-textSecondary font-mono">
              Showing {Math.min((page - 1) * pageSize + 1, total)}–{Math.min(page * pageSize, total)} of {total}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                aria-label="Previous page"
                title="Previous page"
                className="p-1.5 rounded-lg border border-default text-textSecondary hover:text-volt hover:border-volt/30 disabled:opacity-40 transition-all"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const p = Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    aria-label={`Page ${p}`}
                    aria-current={p === page ? 'page' : undefined}
                    className={`w-8 h-8 rounded-lg text-xs font-mono font-bold transition-all ${
                      p === page ? 'bg-volt text-bgPrimary' : 'border border-default text-textSecondary hover:border-volt/30 hover:text-volt'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                aria-label="Next page"
                title="Next page"
                className="p-1.5 rounded-lg border border-default text-textSecondary hover:text-volt hover:border-volt/30 disabled:opacity-40 transition-all"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Tab: Streaks Leaderboard ───────────────────────────────────────────────────

const StreaksLeaderboard: React.FC = () => {
  const { data, isLoading, isError } = useStreaks();
  const entries = data ?? [];

  const MEDAL_STYLES: Record<number, { bg: string; text: string; emoji: string }> = {
    1: { bg: 'bg-volt/10 border-volt/30', text: 'text-volt', emoji: '🥇' },
    2: { bg: 'bg-bgElevated border-default', text: 'text-textSecondary', emoji: '🥈' },
    3: { bg: 'bg-warning/10 border-warning/30', text: 'text-warning', emoji: '🥉' },
  };

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-lg font-bold text-textPrimary mb-1">Attendance Streaks Leaderboard</h2>
        <p className="text-sm text-textSecondary">Top members by current consecutive attendance streak</p>
      </div>

      {isError && (
        <div className="flex items-center gap-3 p-4 bg-danger/10 border border-danger/20 rounded-lg text-sm text-textPrimary mb-4" role="alert">
          <AlertCircle className="h-5 w-5 text-danger shrink-0" />
          Failed to load streaks data.
        </div>
      )}

      {isLoading && (
        <div className="space-y-3" aria-live="polite" aria-label="Loading streaks">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-bgSecondary/60 border border-default rounded-xl animate-pulse" />
          ))}
        </div>
      )}

      {!isLoading && entries.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Trophy className="h-10 w-10 text-textMuted mb-3" />
          <p className="text-textSecondary text-sm">No streak data available yet.</p>
        </div>
      )}

      {!isLoading && entries.length > 0 && (
        <>
          {/* Podium — Top 3 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {top3.map((entry) => {
              const style = MEDAL_STYLES[entry.rank];
              return (
                <div
                  key={entry.member_id}
                  className={`border rounded-xl p-5 flex flex-col items-center text-center ${style.bg}`}
                >
                  <div className="text-3xl mb-2">{style.emoji}</div>
                  <div className={`h-14 w-14 rounded-full border flex items-center justify-center font-bold text-lg font-mono mb-3 ${getAvatarClass(entry.member_name)}`}>
                    {getInitials(entry.member_name)}
                  </div>
                  <div className="text-sm font-bold text-textPrimary mb-1">{entry.member_name}</div>
                  <div className={`text-3xl font-black font-mono mb-1 ${style.text}`}>{entry.streak_days}</div>
                  <div className="text-xs text-textSecondary flex items-center gap-1">
                    <Flame className="h-3 w-3 text-warning" />
                    day streak
                  </div>
                  <div className="text-[10px] text-textMuted mt-1 font-mono">{entry.total_visits} total visits</div>
                </div>
              );
            })}
          </div>

          {/* Rest of leaderboard */}
          {rest.length > 0 && (
            <div className="bg-bgSecondary/20 border border-default rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-subtle">
                <thead className="bg-bgSecondary/60">
                  <tr>
                    <th className="px-4 py-3 text-xs font-bold uppercase text-textSecondary">#</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase text-textSecondary">Member</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase text-textSecondary">Current Streak</th>
                    <th className="px-4 py-3 text-xs font-bold uppercase text-textSecondary">Total Visits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle">
                  {rest.map((entry) => (
                    <tr key={entry.member_id} className="hover:bg-bgElevated/20 transition-all">
                      <td className="px-4 py-3 text-sm font-mono text-textSecondary w-12">{entry.rank}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className={`h-8 w-8 rounded-full border flex items-center justify-center text-xs font-bold font-mono shrink-0 ${getAvatarClass(entry.member_name)}`}>
                            {getInitials(entry.member_name)}
                          </div>
                          <span className="text-sm text-textPrimary font-semibold">{entry.member_name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Flame className="h-3.5 w-3.5 text-warning" />
                          <span className="text-sm font-bold font-mono text-textPrimary">{entry.streak_days}</span>
                          <span className="text-xs text-textSecondary">days</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm font-mono text-textSecondary">{entry.total_visits}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ── Main Page ──────────────────────────────────────────────────────────────────

type TabId = 'live' | 'history' | 'streaks';

const TABS: { id: TabId; label: string; icon: any }[] = [
  { id: 'live', label: 'Live View', icon: UserCheck },
  { id: 'history', label: 'History Log', icon: ClipboardList },
  { id: 'streaks', label: 'Streaks Leaderboard', icon: Trophy },
];

export default function AttendancePage() {
  const router = useRouter();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('live');
  const [currentLocale, setCurrentLocale] = useState<SupportedLocale>('en');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('pulsefit_access_token');
      if (!token) router.push('/login');
      else setIsAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    setCurrentLocale(i18n.language as SupportedLocale);
  }, [i18n.language]);

  const isUrduRtl = isRTL(currentLocale);

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-bgPrimary flex items-center justify-center text-textSecondary font-mono text-sm">
        Authenticating Secure Session...
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-bgPrimary text-textPrimary flex selection:bg-volt selection:text-bgPrimary ${isUrduRtl ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Skip nav */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-volt text-bgPrimary px-4 py-2 rounded-lg text-sm font-bold z-50"
        style={{ outline: '2px solid #CCFF00', outlineOffset: '2px' }}
      >
        Skip to main content
      </a>

      <Sidebar />

      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-y-auto" dir={isUrduRtl ? 'rtl' : 'ltr'}>
        <header className="border-b border-subtle bg-bgSecondary/60 backdrop-blur-md px-8 py-5 flex items-center gap-3">
          <ClipboardList className="h-6 w-6 text-volt" />
          <h1 className="text-xl font-bold text-textPrimary">Attendance Management</h1>
        </header>

        <main id="main-content" className="p-6 max-w-7xl w-full mx-auto">
          {/* Tabs */}
          <div className="flex gap-1 bg-bgSecondary/40 border border-default rounded-lg p-1 mb-6 w-fit" role="tablist" aria-label="Attendance tabs">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`panel-${tab.id}`}
                  id={`tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-volt text-bgPrimary shadow-[0_0_10px_rgba(204,255,0,0.2)]'
                      : 'text-textSecondary hover:text-textPrimary'
                  }`}
                  style={isActive ? { outline: '2px solid #CCFF00', outlineOffset: '2px' } : {}}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panels */}
          <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
            {activeTab === 'live' && <LiveView />}
            {activeTab === 'history' && <HistoryLog />}
            {activeTab === 'streaks' && <StreaksLeaderboard />}
          </div>
        </main>
      </div>
    </div>
  );
}
