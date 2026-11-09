import React from 'react';
import { colors } from '../tokens';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  children,
  className = '',
  disabled,
  ...rest
}) => {
  const hasCustomRadius = /\brounded(-[a-z0-9]+)?\b/.test(className);
  const hasCustomBg = /\bbg-[^\s]+/.test(className);
  const hasCustomText = /\btext-(white|black|slate|gray|emerald|amber|red|blue|rose|green|\[[^\]]+\])/.test(className);

  const sizeClasses = {
    sm: `px-3.5 py-1.5 text-xs ${hasCustomRadius ? '' : 'rounded-xl'}`,
    md: `px-4 py-2.5 text-xs sm:text-sm ${hasCustomRadius ? '' : 'rounded-xl'}`,
    lg: `px-6 py-3 text-sm sm:text-base ${hasCustomRadius ? '' : 'rounded-2xl'}`
  }[size];

  const variantClasses = {
    primary: `${hasCustomBg ? '' : 'bg-[#008751] hover:bg-[#00663C] disabled:bg-[#008751]/60'} ${hasCustomText ? '' : 'text-white'} shadow-sm hover:shadow transition-all font-bold`,
    secondary: `${hasCustomBg ? '' : 'bg-[#EAF8EF] hover:bg-[#d5f0de]'} ${hasCustomText ? '' : 'text-[#008751]'} font-bold border border-[#008751]/20 disabled:opacity-50`,
    outline: `border border-slate-300 ${hasCustomBg ? '' : 'bg-white hover:bg-slate-50 disabled:bg-slate-100'} ${hasCustomText ? '' : 'text-slate-700 hover:text-slate-900'} font-bold`,
    danger: `${hasCustomBg ? '' : 'bg-red-600 hover:bg-red-700 disabled:bg-red-400'} ${hasCustomText ? '' : 'text-white'} shadow-sm font-bold`,
    ghost: `${hasCustomText ? '' : 'text-slate-600 hover:text-slate-900'} ${hasCustomBg ? '' : 'hover:bg-slate-100'} font-semibold`
  }[variant];

  return (
    <button
      className={`inline-flex items-center justify-center transition-all focus:outline-none focus:ring-2 focus:ring-[#008751]/50 disabled:cursor-not-allowed ${sizeClasses} ${variantClasses} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      )}
      {children}
    </button>
  );
};
