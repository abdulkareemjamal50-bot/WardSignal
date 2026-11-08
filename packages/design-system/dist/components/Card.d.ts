import React from 'react';
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
    hoverable?: boolean;
}
export declare const Card: React.FC<CardProps>;
