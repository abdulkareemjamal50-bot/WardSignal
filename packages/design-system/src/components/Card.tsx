import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({ hoverable = false, children, className = '', ...rest }) => {
  return (
    <div
      className={`bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden ${
        hoverable ? 'hover:shadow-md hover:border-gray-300 transition-all duration-150' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
