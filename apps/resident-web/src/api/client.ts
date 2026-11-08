import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Auto attach JWT token from localStorage if available in browser
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('wardsignal_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export const api = {
  auth: {
    register: async (data: { email: string; password: string; name?: string }) => {
      const res = await apiClient.post('/auth/register', data);
      return res.data;
    },
    login: async (data: { email: string; password: string }) => {
      const res = await apiClient.post('/auth/login', data);
      return res.data;
    },
    getMe: async () => {
      const res = await apiClient.get('/auth/me');
      return res.data;
    },
    forgotPassword: async (email: string) => {
      const res = await apiClient.post('/auth/forgot-password', { email });
      return res.data;
    },
    resetPassword: async (data: { email: string; newPassword: string }) => {
      const res = await apiClient.post('/auth/reset-password', data);
      return res.data;
    }
  },
  reports: {
    list: async (params?: {
      reporterId?: string;
      status?: string;
      categoryId?: string;
      search?: string;
      limit?: number;
      offset?: number;
    }) => {
      const res = await apiClient.get('/reports', { params });
      return res.data;
    },
    getById: async (id: string) => {
      const res = await apiClient.get(`/reports/${id}`);
      return res.data;
    },
    create: async (data: {
      title: string;
      description: string;
      severity: string;
      categoryId: string;
      latitude?: number;
      longitude?: number;
      publicArea?: string;
      images?: string[];
    }) => {
      const res = await apiClient.post('/reports', data);
      return res.data;
    },
    support: async (id: string) => {
      const res = await apiClient.post(`/reports/${id}/support`);
      return res.data;
    },
    flag: async (id: string, reason?: string) => {
      const res = await apiClient.post(`/reports/${id}/flag`, { reason });
      return res.data;
    }
  },
  meta: {
    getCategories: async () => {
      const res = await apiClient.get('/meta/categories');
      return res.data;
    },
    getDepartments: async () => {
      const res = await apiClient.get('/meta/departments');
      return res.data;
    }
  }
};
