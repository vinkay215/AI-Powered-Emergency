import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: {
    position: 'bottom-right',
  },
  async redirects() {
    return [
      { source: '/login', destination: '/dang-nhap', permanent: true },
      { source: '/unauthorized', destination: '/khong-co-quyen', permanent: true },

      { source: '/nurse', destination: '/nurse/bang-dieu-khien', permanent: false },
      { source: '/nurse/dashboard', destination: '/nurse/bang-dieu-khien', permanent: true },
      { source: '/nurse/patients/new', destination: '/nurse/tiep-nhan', permanent: true },
      { source: '/nurse/patients', destination: '/nurse/benh-nhan', permanent: true },
      { source: '/nurse/queue', destination: '/nurse/hang-doi', permanent: true },
      { source: '/nurse/beds', destination: '/nurse/giuong', permanent: true },
      { source: '/nurse/ed-stays/:id/triage', destination: '/nurse/phan-loai/:id', permanent: true },
      { source: '/nurse/triage/:id', destination: '/nurse/phan-loai/:id', permanent: true },
      { source: '/nurse/ed-stays/:id', destination: '/nurse/luot-cap-cuu/:id', permanent: true },

      { source: '/doctor', destination: '/doctor/bang-dieu-khien', permanent: false },
      { source: '/doctor/dashboard', destination: '/doctor/bang-dieu-khien', permanent: true },
      { source: '/doctor/cases', destination: '/doctor/ca-benh', permanent: true },
      { source: '/doctor/ai', destination: '/doctor/ho-tro-ai', permanent: true },
      { source: '/doctor/beds', destination: '/doctor/giuong', permanent: true },
      { source: '/doctor/ed-stays/:id', destination: '/doctor/luot-cap-cuu/:id', permanent: true },

      { source: '/manager', destination: '/manager/bang-dieu-khien', permanent: false },
      { source: '/manager/dashboard', destination: '/manager/bang-dieu-khien', permanent: true },
      { source: '/manager/queue', destination: '/manager/hang-doi', permanent: true },
      { source: '/manager/beds/grid', destination: '/manager/giuong/so-do', permanent: true },
      { source: '/manager/beds', destination: '/manager/giuong', permanent: true },
      { source: '/manager/performance', destination: '/manager/hieu-suat', permanent: true },
      { source: '/manager/alerts', destination: '/manager/canh-bao', permanent: true },

      { source: '/admin', destination: '/admin/bang-dieu-khien', permanent: false },
      { source: '/admin/dashboard', destination: '/admin/bang-dieu-khien', permanent: true },
      { source: '/admin/users', destination: '/admin/nguoi-dung', permanent: true },
      { source: '/admin/roles', destination: '/admin/vai-tro', permanent: true },
      { source: '/admin/resources', destination: '/admin/tai-nguyen', permanent: true },
      { source: '/admin/ai-models', destination: '/admin/mo-hinh-ai', permanent: true },
      { source: '/admin/audit', destination: '/admin/nhat-ky', permanent: true },
      { source: '/admin/monitoring', destination: '/admin/giam-sat', permanent: true },
      { source: '/admin/settings', destination: '/admin/cai-dat', permanent: true },
      { source: '/admin/queue-config', destination: '/admin/cau-hinh-hang-doi', permanent: true },
    ];
  },
};

export default nextConfig;
