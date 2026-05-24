/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@pulsefit/types',
    '@pulsefit/i18n',
    '@pulsefit/ui-tokens',
    '@pulsefit/utils',
    '@pulsefit/validators',
    '@pulsefit/api-client'
  ]
};

module.exports = nextConfig;
