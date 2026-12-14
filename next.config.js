/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['images.unsplash.com', 'plus.unsplash.com'],
  },
  experimental: {
    serverComponentsExternalPackages: ['sql.js', 'bcryptjs'],
  },
};

module.exports = nextConfig;
