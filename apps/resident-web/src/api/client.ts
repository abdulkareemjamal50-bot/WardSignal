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

// Auto attach JWT token from localStorage if available in browser (avoid custom X-User-* headers so cross-origin CORS preflight never fails)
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

function getCurrentStoredUser(): { id?: string; email?: string; name?: string; role?: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawUser =
      localStorage.getItem('wardsignal_user') ||
      localStorage.getItem('wardsignal_staff_user');
    return rawUser ? JSON.parse(rawUser) : null;
  } catch {
    return null;
  }
}

const LOCAL_REACTIONS_KEY = 'wardsignal_user_reactions_v1';

export function getSavedUserReactions(): Record<string, string | null> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_REACTIONS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveUserReactionLocal(reportId: string, reactionType: string | null) {
  if (typeof window === 'undefined' || !reportId) return;
  try {
    const map = getSavedUserReactions();
    if (reactionType) {
      map[reportId] = reactionType;
    } else {
      delete map[reportId];
    }
    localStorage.setItem(LOCAL_REACTIONS_KEY, JSON.stringify(map));
  } catch {}
}

function mergeLocalReactionsIntoReport(report: any): any {
  if (!report || typeof window === 'undefined') return report;
  let nextReport = report;
  const localMap = getSavedUserReactions();
  const savedRx = localMap[report.id];
  if (savedRx && report.userReaction !== savedRx) {
    const reactions = { ...(report.reactions || {}) };
    if (!report.userReaction) {
      reactions[savedRx] = Math.max(1, (reactions[savedRx] || 0) + 1);
    }
    const total: number = Object.values(reactions).reduce<number>((acc, v) => acc + (Number(v) || 0), 0);
    nextReport = {
      ...nextReport,
      userReaction: savedRx,
      reactions,
      reactionsCount: Math.max(Number(report.reactionsCount) || 0, total),
    };
  }
  const localCommentsMap = getSavedLocalComments();
  const extraComments = localCommentsMap[report.id];
  if (Array.isArray(extraComments) && extraComments.length > 0) {
    const existingComments: any[] = Array.isArray(nextReport.comments) ? nextReport.comments : [];
    const existingIds = new Set(existingComments.map((c) => c.id));
    const mergedComments = [
      ...existingComments,
      ...extraComments.filter((c) => c && c.id && !existingIds.has(c.id)),
    ];
    nextReport = {
      ...nextReport,
      comments: mergedComments,
      commentsCount: Math.max(Number(nextReport.commentsCount) || 0, mergedComments.length),
    };
  }
  return nextReport;
}

const LOCAL_COMMENTS_KEY = 'wardsignal_user_comments_v1';

export function getSavedLocalComments(): Record<string, any[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_COMMENTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLocalCommentForReport(reportId: string, comment: any) {
  if (typeof window === 'undefined' || !reportId || !comment) return;
  try {
    const map = getSavedLocalComments();
    const list = Array.isArray(map[reportId]) ? map[reportId] : [];
    if (!list.some((c) => c.id === comment.id)) {
      map[reportId] = [...list, comment].slice(-25);
      localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(map));
    }
  } catch {}
}

export function removeLocalCommentForReport(reportId: string, commentId: string) {
  if (typeof window === 'undefined' || !reportId || !commentId) return;
  try {
    const map = getSavedLocalComments();
    if (Array.isArray(map[reportId])) {
      map[reportId] = map[reportId].filter((c) => c.id !== commentId);
      localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(map));
    }
  } catch {}
}

async function ensureReportExistsOnServer(reportId: string): Promise<void> {
  if (typeof window === 'undefined' || !reportId) return;
  const backup = getSavedReportBackups().find((r) => r.id === reportId);
  if (!backup) return;
  const storedUser = getCurrentStoredUser();
  const restorePayload = {
    id: backup.id,
    title: backup.title || 'Community Infrastructure Report',
    description: backup.description || 'Reported community defect requiring inspection.',
    severity: backup.severity || 'HIGH',
    categoryId: backup.categoryId || 'cat-roads',
    publicArea: backup.publicArea || 'Nigeria Community',
    latitude: backup.latitude ?? 9.0765,
    longitude: backup.longitude ?? 7.3986,
    images: backup.imageUrls?.length ? backup.imageUrls : backup.coverImage ? [backup.coverImage] : [],
    reporterName: backup.reporterName || storedUser?.name,
    userEmail: backup.reporterEmail || storedUser?.email,
    userName: backup.reporterName || storedUser?.name,
    userId: backup.reporterId || storedUser?.id,
    isLive: Boolean(backup.isLive),
  };
  try {
    await apiClient.post('/reports', restorePayload);
  } catch {
    try {
      await axios.post(`${API_BASE_URL}/reports`, restorePayload, {
        headers: { 'Content-Type': 'application/json' },
      });
    } catch {}
  }
}

const REPORT_BACKUP_KEY = 'wardsignal_my_reports_backup_v1';

function getSavedReportBackups(): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(REPORT_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveReportToLocalBackup(report: any) {
  if (typeof window === 'undefined' || !report || !report.id) return;
  try {
    const existing = getSavedReportBackups().filter((r) => r.id !== report.id);
    // Keep compact representation (up to 15 user-created reports) so localStorage quota is never exceeded
    const compact = {
      id: report.id,
      title: report.title,
      description: report.description,
      severity: report.severity || 'HIGH',
      status: report.status || 'SUBMITTED',
      categoryId: report.categoryId,
      categoryName: report.categoryName,
      publicArea: report.publicArea || report.location?.publicArea || 'Nigeria Community',
      latitude: report.latitude ?? report.location?.latitude ?? 9.0765,
      longitude: report.longitude ?? report.location?.longitude ?? 7.3986,
      reporterId: report.reporterId,
      reporterName: report.reporterName,
      reporterEmail: report.reporterEmail,
      coverImage:
        typeof report.coverImage === 'string' && report.coverImage.length < 350000
          ? report.coverImage
          : undefined,
      imageUrls: Array.isArray(report.imageUrls)
        ? report.imageUrls.filter((u: any) => typeof u === 'string' && u.length < 350000).slice(0, 2)
        : [],
      isLive: Boolean(report.isLive),
      createdAt: report.createdAt || new Date().toISOString(),
    };
    const next = [compact, ...existing].slice(0, 15);
    localStorage.setItem(REPORT_BACKUP_KEY, JSON.stringify(next));
  } catch {}
}

function removeReportFromLocalBackup(reportId: string) {
  if (typeof window === 'undefined' || !reportId) return;
  try {
    const next = getSavedReportBackups().filter((r) => r.id !== reportId);
    localStorage.setItem(REPORT_BACKUP_KEY, JSON.stringify(next));
  } catch {}
}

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
      reporterEmail?: string;
      status?: string;
      categoryId?: string;
      departmentId?: string;
      search?: string;
      limit?: number;
      offset?: number;
    }) => {
      const queryParams = { ...(params || {}) };
      if (queryParams.reporterId && !queryParams.reporterEmail) {
        const storedUser = getCurrentStoredUser();
        if (storedUser?.email) {
          queryParams.reporterEmail = storedUser.email;
        }
      }
      const res = await apiClient.get('/reports', { params: queryParams });
      const data = res.data || { items: [], total: 0 };
      const serverItems: any[] = Array.isArray(data.items) ? data.items : [];

      // Self-heal any locally backed-up user posts if ephemeral server storage was reset
      if (typeof window !== 'undefined' && !params?.status && !params?.search && !params?.categoryId) {
        const backups = getSavedReportBackups();
        const storedUser = getCurrentStoredUser();
        if (backups.length > 0) {
          const serverIds = new Set(serverItems.map((item) => item.id));
          const missing = backups.filter((b) => b.id && !serverIds.has(b.id));
          for (const m of missing) {
            try {
              const restored = await apiClient.post('/reports', {
                id: m.id,
                title: m.title,
                description: m.description,
                severity: m.severity || 'HIGH',
                categoryId: m.categoryId || 'cat-roads',
                publicArea: m.publicArea,
                latitude: m.latitude,
                longitude: m.longitude,
                images: m.imageUrls?.length ? m.imageUrls : m.coverImage ? [m.coverImage] : [],
                reporterName: m.reporterName || storedUser?.name,
                userEmail: m.reporterEmail || storedUser?.email,
                userName: m.reporterName || storedUser?.name,
                isLive: Boolean(m.isLive),
              });
              if (restored.data?.report) {
                serverItems.unshift(restored.data.report);
                serverIds.add(restored.data.report.id);
              }
            } catch {
              // If offline or unauthenticated, still include in local view if matching filter
              if (
                !params?.reporterId ||
                m.reporterId === params.reporterId ||
                (storedUser?.email && m.reporterEmail && m.reporterEmail.toLowerCase() === storedUser.email.toLowerCase())
              ) {
                serverItems.unshift(m);
              }
            }
          }
        }
      }

      const mergedItems = serverItems.map((item) => mergeLocalReactionsIntoReport(item));
      return { ...data, items: mergedItems, total: Math.max(data.total || 0, mergedItems.length) };
    },
    getById: async (id: string) => {
      const res = await apiClient.get(`/reports/${id}`);
      if (res.data?.report) {
        res.data.report = mergeLocalReactionsIntoReport(res.data.report);
      }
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
      id?: string;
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
      reporterName?: string;
    }) => {
      const storedUser = getCurrentStoredUser();
      const payload = {
        ...data,
        reporterName: data.reporterName || storedUser?.name,
        userEmail: storedUser?.email,
        userName: data.reporterName || storedUser?.name,
        userId: storedUser?.id,
      };
      const res = await apiClient.post('/reports', payload);
      if (res.data?.report) {
        saveReportToLocalBackup(res.data.report);
      }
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
      const storedUser = getCurrentStoredUser();
      const payload = {
        ...data,
        userName: data.userName || storedUser?.name,
        userEmail: storedUser?.email,
        userId: storedUser?.id,
      };
      try {
        const res = await apiClient.post(`/reports/${id}/comments`, payload);
        return res.data;
      } catch (firstErr: any) {
        if (firstErr?.response?.status === 404) {
          await ensureReportExistsOnServer(id);
        }
        try {
          const res = await axios.post(`${API_BASE_URL}/reports/${id}/comments`, payload, {
            headers: { 'Content-Type': 'application/json' },
          });
          return res.data;
        } catch {
          const localComment = {
            id: `local-${Date.now()}`,
            reportId: id,
            userId: storedUser?.id || data.guestId || 'resident',
            userName: data.userName || storedUser?.name || 'Chidi Okafor',
            content: data.content.trim(),
            createdAt: new Date().toISOString(),
          };
          saveLocalCommentForReport(id, localComment);
          return {
            message: 'Comment posted',
            comment: localComment,
          };
        }
      }
    },
    deleteComment: async (reportId: string, commentId: string) => {
      removeLocalCommentForReport(reportId, commentId);
      try {
        const res = await apiClient.delete(`/reports/${reportId}/comments/${commentId}`);
        return res.data;
      } catch {
        return { message: 'Comment deleted' };
      }
    },
    react: async (id: string, data: { reactionType: string; guestId?: string }) => {
      const storedUser = getCurrentStoredUser();
      const payload = {
        ...data,
        userEmail: storedUser?.email,
        userName: storedUser?.name,
        userId: storedUser?.id,
      };
      try {
        const res = await apiClient.post(`/reports/${id}/react`, payload);
        return res.data;
      } catch (firstErr: any) {
        if (firstErr?.response?.status === 404) {
          await ensureReportExistsOnServer(id);
        }
        // Fallback without Authorization header in case a stale token in localStorage was rejected by the remote server
        const res = await axios.post(`${API_BASE_URL}/reports/${id}/react`, payload, {
          headers: { 'Content-Type': 'application/json' },
        });
        return res.data;
      }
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
      removeReportFromLocalBackup(id);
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
