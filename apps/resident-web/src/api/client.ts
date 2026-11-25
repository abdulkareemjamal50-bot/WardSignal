import axios from 'axios';

const isBrowser = typeof window !== 'undefined';
const isLocalhost =
  isBrowser &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '0.0.0.0');

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (isBrowser && !isLocalhost
    ? 'https://fix9ja-mobile.onrender.com'
    : 'http://localhost:8000');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Auto attach JWT token from localStorage if available in browser
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const url = config.url || '';
    const isPublicAuth =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/forgot-password') ||
      url.includes('/auth/reset-password');
    if (!isPublicAuth) {
      const token =
        localStorage.getItem('wardsignal_token') ||
        localStorage.getItem('wardsignal_staff_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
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
    updateProfile: async (data: {
      name?: string;
      avatar?: string;
      phone?: string;
      community?: string;
      bio?: string;
    }) => {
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
      departmentId?: string;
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
    addComment: async (
      id: string,
      data: { content: string; userName?: string; guestId?: string }
    ) => {
      const res = await apiClient.post(`/reports/${id}/comments`, data);
      return res.data;
    },
    deleteComment: async (reportId: string, commentId: string) => {
      const res = await apiClient.delete(`/reports/${reportId}/comments/${commentId}`);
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
    joinLive: async (
      id: string,
      data?: { viewerName?: string; viewerAvatar?: string; guestId?: string }
    ) => {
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
    },
    updateStatus: async (id: string, data: { status?: string; severity?: string; note?: string }) => {
      const res = await apiClient.patch(`/reports/${id}/status`, data);
      return res.data;
    },
    verifyFix: async (id: string, data: { fixed: boolean; note?: string }) => {
      const res = await apiClient.post(`/reports/${id}/verify-fix`, data);
      return res.data;
    },
    assign: async (id: string, data: { assignedStaffId?: string; departmentId?: string }) => {
      const res = await apiClient.patch(`/reports/${id}/assign`, data);
      return res.data;
    },
    addInternalNote: async (id: string, content: string) => {
      const res = await apiClient.post(`/reports/${id}/notes`, { content });
      return res.data;
    },
    getInternalNotes: async (id: string) => {
      const res = await apiClient.get(`/reports/${id}/notes`);
      return res.data;
    },
    addPublicResponse: async (id: string, content: string) => {
      const res = await apiClient.post(`/reports/${id}/response`, { content });
      return res.data;
    },
    merge: async (id: string, targetReportId: string) => {
      const res = await apiClient.post(`/reports/${id}/merge`, { targetReportId });
      return res.data;
    },
    delete: async (id: string) => {
      const res = await apiClient.delete(`/reports/${id}`);
      return res.data;
    }
  },
  users: {
    listAll: async () => {
      const res = await apiClient.get('/users/all');
      return res.data;
    },
    listStaff: async () => {
      const res = await apiClient.get('/users/staff');
      return res.data;
    },
    createStaff: async (data: {
      email: string;
      password: string;
      name?: string;
      role?: string;
      departmentId?: string;
      position?: string;
      employeeCode?: string;
      community?: string;
      phone?: string;
      avatar?: string;
      bio?: string;
    }) => {
      const res = await apiClient.post('/users/staff', data);
      return res.data;
    },
    createAccount: async (data: {
      email: string;
      password: string;
      name?: string;
      role?: string;
      departmentId?: string;
      position?: string;
      employeeCode?: string;
      community?: string;
      phone?: string;
      avatar?: string;
      bio?: string;
    }) => {
      const res = await apiClient.post('/users/create', data);
      return res.data;
    },
    updateRole: async (id: string, role: string, departmentId?: string, position?: string) => {
      const res = await apiClient.patch(`/users/${id}/role`, { role, departmentId, position });
      return res.data;
    },
    deleteUser: async (id: string) => {
      const res = await apiClient.delete(`/users/${id}`);
      return res.data;
    }
  },
  notifications: {
    list: async () => {
      const res = await apiClient.get('/users/notifications');
      return res.data;
    },
    markRead: async (id: string) => {
      const res = await apiClient.post(`/users/notifications/${id}/read`);
      return res.data;
    },
    markAllRead: async () => {
      const res = await apiClient.post('/users/notifications/read-all');
      return res.data;
    }
  },
  meta: {
    getStats: async () => {
      const res = await apiClient.get('/meta/stats');
      return res.data;
    },
    getCategories: async () => {
      const res = await apiClient.get('/meta/categories');
      return res.data;
    },
    createCategory: async (data: { name: string; description?: string }) => {
      const res = await apiClient.post('/meta/categories', data);
      return res.data;
    },
    deleteCategory: async (id: string) => {
      const res = await apiClient.delete(`/meta/categories/${id}`);
      return res.data;
    },
    getDepartments: async () => {
      const res = await apiClient.get('/meta/departments');
      return res.data;
    },
    createDepartment: async (data: { name: string }) => {
      const res = await apiClient.post('/meta/departments', data);
      return res.data;
    },
    deleteDepartment: async (id: string) => {
      const res = await apiClient.delete(`/meta/departments/${id}`);
      return res.data;
    },
    getAuditLogs: async (params?: { limit?: number; offset?: number }) => {
      const res = await apiClient.get('/meta/audit-logs', { params });
      return res.data;
    }
  }
};
