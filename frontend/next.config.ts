import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: '/nurse',
        destination: '/nurse/dashboard',
        permanent: true,
      },
      {
        source: '/doctor',
        destination: '/doctor/dashboard',
        permanent: true,
      },
      {
        source: '/manager',
        destination: '/manager/dashboard',
        permanent: true,
      },
      {
        source: '/admin',
        destination: '/admin/queue-config',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
