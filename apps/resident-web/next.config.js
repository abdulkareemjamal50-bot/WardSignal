/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@design-system/react'],
  reactStrictMode: true,
  images: {
    domains: ['images.unsplash.com']
  }
};

module.exports = nextConfig;
