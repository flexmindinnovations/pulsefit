import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '@pulsefit/types';

// ── Axios instance ─────────────────────────────────────────────────────────────
const API_BASE = typeof window !== 'undefined' && window.location.hostname
  ? `http://${window.location.hostname}:8000/api/v1`
  : 'http://localhost:8000/api/v1';

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15_000,
});

// ── Request interceptor: attach access token ───────────────────────────────────
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('pulsefit_access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// ── Response interceptor: handle 401 + token refresh ──────────────────────────
apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config as AxiosRequestConfig & { _retry?: boolean };
    if (error.response?.status === 401 && !original._retry && typeof window !== 'undefined') {
      original._retry = true;
      const refreshToken = localStorage.getItem('pulsefit_refresh_token');
      if (refreshToken) {
        try {
          const { data } = await apiClient.post('/auth/refresh', { refresh_token: refreshToken });
          localStorage.setItem('pulsefit_access_token', data.access_token);
          if (original.headers) {
            original.headers.Authorization = `Bearer ${data.access_token}`;
          }
          return apiClient(original);
        } catch {
          localStorage.removeItem('pulsefit_access_token');
          localStorage.removeItem('pulsefit_refresh_token');
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  },
);

// ── Query key factory ─────────────────────────────────────────────────────────
export const queryKeys = {
  auth: { me: () => ['auth', 'me'] as const },
  members: {
    list: (params?: object) => ['members', 'list', params] as const,
    detail: (id: string) => ['members', 'detail', id] as const,
    profile: () => ['members', 'profile'] as const,
    workout: () => ['members', 'workout'] as const,
    diet: () => ['members', 'diet'] as const,
  },
  classes: {
    schedules: (params?: object) => ['classes', 'schedules', params] as const,
    bookings: () => ['classes', 'bookings'] as const,
  },
  attendance: {
    history: (memberId?: string) => ['attendance', 'history', memberId] as const,
    peakHours: () => ['attendance', 'peak-hours'] as const,
    qrToken: () => ['attendance', 'qr-token'] as const,
  },
  payments: {
    list: (memberId?: string) => ['payments', 'list', memberId] as const,
    history: () => ['payments', 'history'] as const,
  },
  plans: {
    list: () => ['plans', 'list'] as const,
  }
} as const;

// ── Auth hooks ─────────────────────────────────────────────────────────────────
interface LoginPayload { email: string; password: string }
interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: { id: string; email: string; role: string; gym_id: string | null };
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation<TokenResponse, ApiError, LoginPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<TokenResponse>('/auth/login', payload);
      return data;
    },
    onSuccess: (data) => {
      localStorage.setItem('pulsefit_access_token', data.access_token);
      localStorage.setItem('pulsefit_refresh_token', data.refresh_token);
      qc.invalidateQueries({ queryKey: queryKeys.auth.me() });
    },
  });
}

export function useMe() {
  return useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: async () => {
      const { data } = await apiClient.get('/auth/me');
      return data;
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      localStorage.removeItem('pulsefit_access_token');
      localStorage.removeItem('pulsefit_refresh_token');
    },
    onSuccess: () => {
      qc.clear();
      window.location.href = '/login';
    },
  });
}

// ── Member CRUD hooks ──────────────────────────────────────────────────────────
export function useMembers(params?: object) {
  return useQuery({
    queryKey: queryKeys.members.list(params),
    queryFn: async () => {
      const { data } = await apiClient.get('/members', { params });
      return data;
    },
  });
}

export function useMemberDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.members.detail(id),
    queryFn: async () => {
      const { data } = await apiClient.get(`/members/${id}`);
      return data;
    },
    enabled: !!id,
  });
}

export function useCreateMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: object) => {
      const { data } = await apiClient.post('/members', payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members'] });
    },
  });
}

export function useUpdateMember(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: object) => {
      const { data } = await apiClient.put(`/members/${id}`, payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members'] });
    },
  });
}

export function useDeleteMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/members/${id}`);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members'] });
    },
  });
}

export function useMemberProfile() {
  return useQuery({
    queryKey: queryKeys.members.profile(),
    queryFn: async () => {
      const { data } = await apiClient.get('/members/me');
      return data;
    },
  });
}

export function useWorkoutPlan() {
  return useQuery({
    queryKey: queryKeys.members.workout(),
    queryFn: async () => {
      const { data } = await apiClient.get('/members/workout-plan');
      return data;
    },
  });
}

export function useDietPlan() {
  return useQuery({
    queryKey: queryKeys.members.diet(),
    queryFn: async () => {
      const { data } = await apiClient.get('/members/diet-plan');
      return data;
    },
  });
}

// ── Class Schedules & Slot Bookings hooks ───────────────────────────────
export function useClassSchedules(params?: object) {
  return useQuery({
    queryKey: queryKeys.classes.schedules(params),
    queryFn: async () => {
      const { data } = await apiClient.get('/classes', { params });
      return data;
    },
  });
}

export function useCreateClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: object) => {
      const { data } = await apiClient.post('/classes', payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

export function useDeleteClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/classes/${id}`);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

export function useBookClassSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (classId: string) => {
      const { data } = await apiClient.post(`/classes/${classId}/book`);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

export function useCancelClassSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (classId: string) => {
      const { data } = await apiClient.delete(`/classes/${classId}/cancel`);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

// ── Biometrics & QR Access Control hooks ──────────────────────────────────────
export function useGenerateQRToken() {
  return useQuery({
    queryKey: queryKeys.attendance.qrToken(),
    queryFn: async () => {
      const { data } = await apiClient.get('/attendance/qr/generate');
      return data;
    },
    refetchInterval: 14 * 1000, // Sync 15s refresh TTL
  });
}

export function useVerifyQRToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { token: string }) => {
      const { data } = await apiClient.post('/attendance/qr/verify', payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
    },
  });
}

export function usePeakHoursAnalysis() {
  return useQuery({
    queryKey: queryKeys.attendance.peakHours(),
    queryFn: async () => {
      const { data } = await apiClient.get('/attendance/peak-hours');
      return data;
    },
  });
}

// ── Payments & GST invoice logs hooks ──────────────────────────────────────────
export function usePayments(params?: object) {
  return useQuery({
    queryKey: queryKeys.payments.list(params ? (params as any).member_id : undefined),
    queryFn: async () => {
      const { data } = await apiClient.get('/payments/history', { params });
      return data;
    },
  });
}

export function useSimulateRazorpayWebhook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: object) => {
      const { data } = await apiClient.post('/payments/webhook/razorpay', payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['members'] });
    },
  });
}

// ── Settings Pricing Plans configuration hooks ───────────────────────────────────
export function useSubscriptionPlans() {
  return useQuery({
    queryKey: queryKeys.plans.list(),
    queryFn: async () => {
      const { data } = await apiClient.get('/plans');
      return data;
    },
  });
}

// ── Gym Settings configuration hooks ───────────────────────────────────────────
export function useGymSettings() {
  return useQuery({
    queryKey: ['settings'] as const,
    queryFn: async () => {
      const { data } = await apiClient.get('/settings');
      return data;
    },
  });
}

export function useUpdateGymSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: object) => {
      const { data } = await apiClient.put('/settings', payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: queryKeys.plans.list() });
    },
  });
}

export function useCreateSubscriptionPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: object) => {
      const { data } = await apiClient.post('/plans', payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.plans.list() });
    },
  });
}

export function useUpdateSubscriptionPlan(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: object) => {
      const { data } = await apiClient.put(`/plans/${id}`, payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.plans.list() });
    },
  });
}

export function useDeleteSubscriptionPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/plans/${id}`);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.plans.list() });
    },
  });
}
