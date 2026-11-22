import React from 'react';

export interface BadgeProps {
  status?: string;
  children?: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ status = 'SUBMITTED', children, className = '' }) => {
  const norm = status.toUpperCase();

  const styles: Record<string, string> = {
    SUBMITTED: 'bg-emerald-50 text-[#147A52] border-emerald-200',
    UNDER_REVIEW: 'bg-emerald-50 text-[#147A52] border-emerald-200',
    REOPENED: 'bg-amber-50 text-amber-800 border-amber-200',
    ACKNOWLEDGED: 'bg-purple-50 text-purple-700 border-purple-200',
    INFO_REQUESTED: 'bg-amber-50 text-amber-700 border-amber-200',
    ASSIGNED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    IN_PROGRESS: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    RESOLVED: 'bg-[#EAF8EF] text-[#008751] border-[#b8e8cb] font-semibold',
    CLOSED: 'bg-gray-100 text-gray-700 border-gray-200',
    REJECTED: 'bg-red-50 text-red-700 border-red-200',
    // Severity
    LOW: 'bg-gray-100 text-gray-700 border-gray-200',
    MEDIUM: 'bg-blue-50 text-blue-700 border-blue-200',
    HIGH: 'bg-amber-50 text-amber-700 border-amber-200',
    CRITICAL: 'bg-red-50 text-red-700 border-red-200',
    // User Roles
    RESIDENT: 'bg-emerald-50 text-[#008751] border-emerald-200 font-semibold',
    STAFF: 'bg-emerald-50 text-[#008751] border-emerald-200 font-semibold',
    SUPERVISOR: 'bg-emerald-50 text-[#008751] border-emerald-200 font-semibold',
    MODERATOR: 'bg-emerald-50 text-[#008751] border-emerald-200 font-semibold',
    ADMIN: 'bg-[#008751] text-white border-[#006B3F] font-bold'
  };

  const style = styles[norm] || 'bg-gray-100 text-gray-800 border-gray-200';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style} ${className}`}>
      {children || status.replace('_', ' ')}
    </span>
  );
};
