import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('wardsignal_staff_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export const api = {
  auth: {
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
    }
  },
  reports: {
    list: async (params?: {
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
    getLiveAlerts: async () => {
      const res = await apiClient.get('/reports/live-alerts');
      return res.data;
    },
    joinLive: async (id: string, data?: { viewerName?: string; viewerAvatar?: string }) => {
      const res = await apiClient.post(`/reports/${id}/live-join`, data || {});
      return res.data;
    },
    getLiveState: async (id: string) => {
      const res = await apiClient.get(`/reports/${id}/live-state`);
      return res.data;
    },
    getComments: async (id: string) => {
      const res = await apiClient.get(`/reports/${id}/comments`);
      return res.data;
    },
    addComment: async (id: string, data: { content: string; userName?: string }) => {
      const res = await apiClient.post(`/reports/${id}/comments`, data);
      return res.data;
    },
    updateStatus: async (id: string, data: { status: string; note?: string }) => {
      const res = await apiClient.patch(`/reports/${id}/status`, data);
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
  meta: {
    getStats: async () => {
      const res = await apiClient.get('/meta/stats');
      return res.data;
    },
    getCategories: async () => {
      const res = await apiClient.get('/meta/categories');
      return res.data;
    },
    getDepartments: async () => {
      const res = await apiClient.get('/meta/departments');
      return res.data;
    },
    getAuditLogs: async (params?: { limit?: number; offset?: number }) => {
      const res = await apiClient.get('/meta/audit-logs', { params });
      return res.data;
    }
  }
};
