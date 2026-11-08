import React from 'react';
export interface BadgeProps {
    status?: string;
    children?: React.ReactNode;
    className?: string;
}
export declare const Badge: React.FC<BadgeProps>;
