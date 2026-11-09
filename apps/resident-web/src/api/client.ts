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
    register: async (data: {
      email: string;
      password: string;
      name?: string;
      avatar?: string;
      phone?: string;
      community?: string;
      bio?: string;
    }) => {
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
    updateProfile: async (data: { name?: string; avatar?: string; phone?: string; community?: string; bio?: string }) => {
      const res = await apiClient.put('/auth/profile', data);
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
    checkArea: async (params: {
      categoryId?: string;
      publicArea?: string;
      title?: string;
      latitude?: number;
      longitude?: number;
    }) => {
      const res = await apiClient.get('/reports/check-area', { params });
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
      videoUrl?: string;
      audioUrl?: string;
      isLive?: boolean;
    }) => {
      const res = await apiClient.post('/reports', data);
      return res.data;
    },
    getComments: async (id: string) => {
      const res = await apiClient.get(`/reports/${id}/comments`);
      return res.data;
    },
    addComment: async (id: string, data: { content: string; userName?: string; guestId?: string }) => {
      const res = await apiClient.post(`/reports/${id}/comments`, data);
      return res.data;
    },
    react: async (id: string, data: { reactionType: string; guestId?: string }) => {
      const res = await apiClient.post(`/reports/${id}/react`, data);
      return res.data;
    },
    support: async (id: string) => {
      const res = await apiClient.post(`/reports/${id}/support`);
      return res.data;
    },
    flag: async (id: string, reason?: string) => {
      const res = await apiClient.post(`/reports/${id}/flag`, { reason });
      return res.data;
    },
    getLiveAlerts: async () => {
      const res = await apiClient.get('/reports/live-alerts');
      return res.data;
    },
    joinLive: async (id: string, data?: { viewerName?: string; viewerAvatar?: string; guestId?: string }) => {
      const res = await apiClient.post(`/reports/${id}/live-join`, data || {});
      return res.data;
    },
    getLiveState: async (id: string) => {
      const res = await apiClient.get(`/reports/${id}/live-state`);
      return res.data;
    },
    pushLiveFrame: async (id: string, frameDataUrl: string) => {
      const res = await apiClient.post(`/reports/${id}/live-frame`, { frameDataUrl });
      return res.data;
    },
    updateLiveMedia: async (
      id: string,
      data: { videoUrl?: string; images?: string[]; title?: string; description?: string }
    ) => {
      const res = await apiClient.patch(`/reports/${id}/live-media`, data);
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
