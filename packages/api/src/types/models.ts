// Type definitions for core entities
export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: string;
  name?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
}

export interface Report {
  id: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  reporterId: string;
  assignedStaffId?: string;
  departmentId?: string;
  categoryId: string;
  createdAt: string;
  updatedAt: string;
}

export interface GeoLocation {
  id: string;
  latitude: number;
  longitude: number;
  publicArea?: string;
  reportId: string;
}

export interface ReportImage {
  id: string;
  url: string;
  reportId: string;
}

export interface ReportStatusHistory {
  id: string;
  status: string;
  changedById: string;
  reportId: string;
  timestamp: string;
  note?: string;
}

export interface InternalNote {
  id: string;
  content: string;
  authorId: string;
  reportId: string;
  createdAt: string;
}

export interface PublicResponse {
  id: string;
  content: string;
  authorId: string;
  reportId: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  targetId?: string;
  payload?: string;
  createdAt: string;
}
