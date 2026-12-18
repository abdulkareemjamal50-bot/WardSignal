import axios from 'axios';

const isBrowser = typeof window !== 'undefined';
const isLocalhost =
  isBrowser &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '0.0.0.0');

const rawEnvApiUrl = (process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
const resolvedEnvApiUrl =
  rawEnvApiUrl === 'https://fix9ja.onrender.com'
    ? 'https://fix9ja-mobile.onrender.com'
    : rawEnvApiUrl;

export const API_BASE_URL =
  resolvedEnvApiUrl ||
  (isBrowser && !isLocalhost
    ? 'https://fix9ja-mobile.onrender.com'
    : 'http://localhost:8000');

// Controls 5-minute video capture/upload UI and active Go Live streaming UI.
export const LIVE_VIDEO_AND_REPLAY_ENABLED = true;
// Enable persistent Cloudinary live replay saving and ended-broadcast replay playback.
export const LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED = true;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Auto attach JWT token from localStorage if available in browser (avoid custom X-User-* headers so cross-origin CORS preflight never fails)
apiClient.interceptors.request.use((config) => {
  if (typeof FormData !== 'undefined' && config.data instanceof FormData && config.headers) {
    // Allow the browser to set multipart/form-data with its generated boundary
    if (typeof (config.headers as any).delete === 'function') {
      (config.headers as any).delete('Content-Type');
    } else {
      delete (config.headers as any)['Content-Type'];
    }
  }
  if (typeof window !== 'undefined') {
    const url = config.url || '';
    const isPublicAuth =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/firebase') ||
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
      const res = await apiClient.post('/api/auth/register/', data);
      return res.data;
    },
    login: async (data: { email: string; password: string }) => {
      const res = await apiClient.post('/api/auth/login/', data);
      return res.data;
    },
    firebaseLogin: async (idToken: string) => {
      const res = await apiClient.post('/api/auth/firebase/', { idToken });
      return res.data;
    },
    getMe: async () => {
      const res = await apiClient.get('/api/auth/me/');
      return res.data;
    },
    updateProfile: async (data: {
      name?: string;
      avatar?: string;
      phone?: string;
      community?: string;
      bio?: string;
    }) => {
      const res = await apiClient.put('/api/auth/profile/', data);
      return res.data;
    },
    forgotPassword: async (email: string) => {
      const res = await apiClient.post('/api/auth/forgot-password/', { email: email.trim() });
      return res.data;
    },
    resetPassword: async (data: { email: string; code: string; newPassword: string }) => {
      const res = await apiClient.post('/api/auth/reset-password/', {
        email: data.email.trim(),
        code: data.code.trim(),
        newPassword: data.newPassword,
      });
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
      const res = await apiClient.get('/api/reports/', { params: queryParams });
      const data = res.data || { items: [], total: 0 };
      const serverItems: any[] = Array.isArray(data.items) ? data.items : [];
      return { ...data, items: serverItems, total: Math.max(data.total || 0, serverItems.length) };
    },
    getById: async (id: string) => {
      const res = await apiClient.get(`/api/reports/${id}/`);
      return res.data;
    },
    checkArea: async (params: {
      categoryId?: string;
      publicArea?: string;
      title?: string;
      latitude?: number;
      longitude?: number;
    }) => {
      const res = await apiClient.get('/api/reports/check-area/', { params });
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
      videoFile?: Blob | File | null;
      durationSeconds?: number;
      audioUrl?: string;
      isLive?: boolean;
      reporterName?: string;
    }) => {
      const storedUser = getCurrentStoredUser();
      const effectiveReporterName = data.reporterName || storedUser?.name;

      if (data.videoFile && typeof FormData !== 'undefined') {
        const formData = new FormData();
        if (data.id) formData.append('id', data.id);
        formData.append('title', data.title);
        formData.append('description', data.description);
        formData.append('severity', data.severity);
        formData.append('categoryId', data.categoryId);
        if (data.publicArea) formData.append('publicArea', data.publicArea);
        if (data.latitude !== undefined) formData.append('latitude', String(data.latitude));
        if (data.longitude !== undefined) formData.append('longitude', String(data.longitude));
        formData.append('images', JSON.stringify(data.images || []));
        if (data.audioUrl) formData.append('audioUrl', data.audioUrl);
        if (data.durationSeconds && data.durationSeconds > 0) {
          formData.append('durationSeconds', String(Math.round(data.durationSeconds)));
        }
        formData.append('isLive', data.isLive ? 'true' : 'false');
        if (effectiveReporterName) {
          formData.append('reporterName', effectiveReporterName);
          formData.append('userName', effectiveReporterName);
        }
        if (storedUser?.email) formData.append('userEmail', storedUser.email);
        if (storedUser?.id) formData.append('userId', storedUser.id);

        const mimeType = (data.videoFile.type || '').toLowerCase();
        const ext = mimeType.includes('webm')
          ? 'webm'
          : mimeType.includes('quicktime')
          ? 'mov'
          : 'mp4';
        const fileName =
          data.videoFile instanceof File && data.videoFile.name
            ? data.videoFile.name
            : `evidence_720p.${ext}`;
        formData.append('video', data.videoFile, fileName);

        const res = await apiClient.post('/api/reports/', formData, {
          timeout: 180000,
        });
        return res.data;
      }

      const { videoFile: _unusedVideoFile, ...jsonData } = data;
      const payload = {
        ...jsonData,
        reporterName: effectiveReporterName,
        userEmail: storedUser?.email,
        userName: effectiveReporterName,
        userId: storedUser?.id,
      };
      const res = await apiClient.post('/api/reports/', payload);
      return res.data;
    },
    getComments: async (id: string) => {
      const res = await apiClient.get(`/api/reports/${id}/comments/`);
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
      const res = await apiClient.post(`/api/reports/${id}/comments/`, payload);
      return res.data;
    },
    editComment: async (reportId: string, commentId: string, content: string) => {
      const res = await apiClient.patch(`/api/reports/${reportId}/comments/${commentId}/`, { content });
      return res.data;
    },
    deleteComment: async (reportId: string, commentId: string) => {
      removeLocalCommentForReport(reportId, commentId);
      const res = await apiClient.delete(`/api/reports/${reportId}/comments/${commentId}/`);
      return res.data;
    },
    react: async (id: string, data: { reactionType: string; guestId?: string }) => {
      const storedUser = getCurrentStoredUser();
      const payload = {
        ...data,
        userEmail: storedUser?.email,
        userName: storedUser?.name,
        userId: storedUser?.id,
      };
      const res = await apiClient.post(`/api/reports/${id}/react/`, payload);
      return res.data;
    },
    support: async (id: string) => {
      const res = await apiClient.post(`/api/reports/${id}/support/`);
      return res.data;
    },
    flag: async (
      id: string,
      data?: string | { category?: string; reason?: string; commentId?: string }
    ) => {
      const payload = typeof data === 'string' ? { reason: data } : data || {};
      const res = await apiClient.post(`/api/reports/${id}/flag/`, payload);
      return res.data;
    },
    getModerationFlags: async (status?: string) => {
      const res = await apiClient.get('/api/reports/moderation-flags/', {
        params: status ? { status } : undefined,
      });
      return res.data;
    },
    resolveModerationFlag: async (
      flagId: string,
      data: { status: 'RESOLVED' | 'DISMISSED' | 'OPEN'; reviewNote?: string }
    ) => {
      const res = await apiClient.patch(`/api/reports/moderation-flags/${flagId}/`, data);
      return res.data;
    },
    getLiveAlerts: async () => {
      const res = await apiClient.get('/api/reports/live-alerts/');
      return res.data;
    },
    joinLive: async (
      id: string,
      data?: { viewerName?: string; viewerAvatar?: string; guestId?: string }
    ) => {
      const res = await apiClient.post(`/api/reports/${id}/live-join/`, data || {});
      return res.data;
    },
    leaveLive: async (id: string, data?: { viewerId?: string; guestId?: string }) => {
      try {
        const res = await apiClient.post(`/api/reports/${id}/live-leave/`, data || {});
        return res.data;
      } catch {
        return { ok: false };
      }
    },
    getLiveState: async (id: string, viewerId?: string, omitFrame = false) => {
      const params = new URLSearchParams();
      if (viewerId) params.set('viewerId', viewerId);
      if (omitFrame) params.set('omitFrame', '1');
      const qs = params.toString();
      const url = qs ? `/api/reports/${id}/live-state/?${qs}` : `/api/reports/${id}/live-state/`;
      const res = await apiClient.get(url);
      return res.data;
    },
    pushLiveFrame: async (id: string, frameDataUrl: string) => {
      const res = await apiClient.post(`/api/reports/${id}/live-frame/`, { frameDataUrl });
      return res.data;
    },
    updateLiveMedia: async (
      id: string,
      data: { videoUrl?: string; images?: string[]; title?: string; description?: string; isLive?: boolean }
    ) => {
      const res = await apiClient.patch(`/api/reports/${id}/live-media/`, data);
      return res.data;
    },
    endLive: async (id: string, data?: { expectingReplay?: boolean; durationSeconds?: number }) => {
      const res = await apiClient.post(`/api/reports/${id}/end-live/`, data || {});
      return res.data;
    },
    uploadReplay: async (
      id: string,
      data: {
        videoFile: Blob | File;
        poster?: string | null;
        title?: string;
        description?: string;
        durationSeconds?: number;
      }
    ) => {
      const formData = new FormData();
      const mimeType = (data.videoFile.type || '').toLowerCase();
      const ext = mimeType.includes('webm')
        ? 'webm'
        : mimeType.includes('quicktime')
        ? 'mov'
        : 'mp4';
      const fileName =
        data.videoFile instanceof File && data.videoFile.name
          ? data.videoFile.name
          : `live_replay.${ext}`;
      formData.append('video', data.videoFile, fileName);
      if (data.title) formData.append('title', data.title);
      if (data.description) formData.append('description', data.description);
      if (data.durationSeconds && data.durationSeconds > 0) {
        formData.append('durationSeconds', String(Math.round(data.durationSeconds)));
      }
      if (data.poster && data.poster.startsWith('data:image/')) {
        try {
          const posterBlob = await fetch(data.poster).then((r) => r.blob());
          formData.append('poster', posterBlob, 'poster.jpg');
        } catch {}
      }
      const res = await apiClient.post(`/api/reports/${id}/replay-upload/`, formData, {
        timeout: 180000,
      });
      return res.data;
    },
    updateStatus: async (id: string, data: { status?: string; severity?: string; note?: string }) => {
      const res = await apiClient.patch(`/api/reports/${id}/status/`, data);
      return res.data;
    },
    verifyFix: async (id: string, data: { fixed: boolean; note?: string }) => {
      const res = await apiClient.post(`/api/reports/${id}/verify-fix/`, data);
      return res.data;
    },
    assign: async (id: string, data: { assignedStaffId?: string; departmentId?: string }) => {
      const res = await apiClient.patch(`/api/reports/${id}/assign/`, data);
      return res.data;
    },
    addInternalNote: async (id: string, content: string) => {
      const res = await apiClient.post(`/api/reports/${id}/notes/`, { content });
      return res.data;
    },
    getInternalNotes: async (id: string) => {
      const res = await apiClient.get(`/api/reports/${id}/notes/`);
      return res.data;
    },
    addPublicResponse: async (id: string, content: string) => {
      const res = await apiClient.post(`/api/reports/${id}/response/`, { content });
      return res.data;
    },
    merge: async (id: string, targetReportId: string) => {
      const res = await apiClient.post(`/api/reports/${id}/merge/`, { targetReportId });
      return res.data;
    },
    delete: async (id: string) => {
      removeReportFromLocalBackup(id);
      const res = await apiClient.delete(`/api/reports/${id}/`);
      return res.data;
    },
    reverseGeocode: async (lat: number, lng: number) => {
      const res = await apiClient.get('/api/reports/reverse-geocode/', {
        params: { lat, lng }
      });
      return res.data;
    }
  },
  users: {
    listAll: async () => {
      const res = await apiClient.get('/api/users/all/');
      return res.data;
    },
    listStaff: async () => {
      const res = await apiClient.get('/api/users/staff/');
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
      const res = await apiClient.post('/api/users/staff/', data);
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
      const res = await apiClient.post('/api/users/create/', data);
      return res.data;
    },
    updateRole: async (id: string, role: string, departmentId?: string, position?: string) => {
      const res = await apiClient.patch(`/api/users/${id}/role/`, { role, departmentId, position });
      return res.data;
    },
    warnUser: async (
      id: string,
      data?: { reason?: string; category?: string; reportId?: string; commentId?: string }
    ) => {
      const res = await apiClient.post(`/api/users/${id}/warn/`, data || { category: 'HATE_SPEECH' });
      return res.data;
    },
    deleteUser: async (id: string) => {
      const res = await apiClient.delete(`/api/users/${id}/`);
      return res.data;
    }
  },
  notifications: {
    list: async () => {
      const res = await apiClient.get('/api/users/notifications/');
      return res.data;
    },
    markRead: async (id: string) => {
      const res = await apiClient.post(`/api/users/notifications/${id}/read/`);
      return res.data;
    },
    markAllRead: async () => {
      const res = await apiClient.post('/api/users/notifications/read-all/');
      return res.data;
    }
  },
  meta: {
    getStats: async () => {
      const res = await apiClient.get('/api/meta/stats/');
      return res.data;
    },
    getCategories: async () => {
      const res = await apiClient.get('/api/meta/categories/');
      return res.data;
    },
    createCategory: async (data: { name: string; description?: string }) => {
      const res = await apiClient.post('/api/meta/categories/', data);
      return res.data;
    },
    deleteCategory: async (id: string) => {
      const res = await apiClient.delete(`/api/meta/categories/${id}/`);
      return res.data;
    },
    getDepartments: async () => {
      const res = await apiClient.get('/api/meta/departments/');
      return res.data;
    },
    createDepartment: async (data: { name: string }) => {
      const res = await apiClient.post('/api/meta/departments/', data);
      return res.data;
    },
    deleteDepartment: async (id: string) => {
      const res = await apiClient.delete(`/api/meta/departments/${id}/`);
      return res.data;
    },
    getAuditLogs: async (params?: { limit?: number; offset?: number }) => {
      const res = await apiClient.get('/api/meta/audit-logs/', { params });
      return res.data;
    }
  }
};
