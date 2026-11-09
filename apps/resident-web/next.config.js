/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@design-system/react'],
  reactStrictMode: true,
  images: {
    domains: ['images.unsplash.com']
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), geolocation=(self)'
          }
        ]
      }
    ];
  }
};

module.exports = nextConfig;
