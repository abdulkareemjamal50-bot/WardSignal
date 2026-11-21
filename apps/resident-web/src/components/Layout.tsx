import React from 'react';
import Head from 'next/head';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  title = 'Fix9ja — Civic Infrastructure Reporting & Tracking',
  description = 'Report potholes, broken streetlights, flooding, and public defects in your community and track agency resolution.'
}) => {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/favicon.png?v=5" />
        <link rel="shortcut icon" href="/favicon.ico?v=5" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=5" />
      </Head>

      <Navbar />

      <main className="flex-1 w-full animate-fade-in">
        {children}
      </main>

      <Footer />
    </div>
  );
};
