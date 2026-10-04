import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: '/nurse',
        destination: '/nurse/dashboard',
        permanent: false,
      },
      {
        source: '/doctor',
        destination: '/doctor/dashboard',
        permanent: false,
      },
      {
        source: '/manager',
        destination: '/manager/dashboard',
        permanent: false,
      },
      {
        source: '/admin',
        destination: '/admin/dashboard',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
