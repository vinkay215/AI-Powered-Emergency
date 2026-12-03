import type * as Icon from 'lucide-react'

type IconName = keyof typeof Icon
export type MenuLeafSubItem = { label: string; href: string; activePath?: string; badge?: string; badgeClassName?: string; target?: '_blank' | '_self' | '_parent' | '_top' }
export type MenuGroupSubItem = { label: string; childItems: MenuLeafSubItem[] }
export type MenuSubItem = MenuLeafSubItem | MenuGroupSubItem
export type MenuItem = { icon: IconName; label: string } & ({ href: string; childItems?: never; badge?: string; badgeClassName?: string; target?: '_blank' | '_self' | '_parent' | '_top' } | { href?: never; childItems: MenuSubItem[]; badge?: string; badgeClassName?: string })
export type NavItem = { groupLabel?: string; items: MenuItem[] }

export const navItems: NavItem[] = [
  { groupLabel: 'Khoa Cấp cứu', items: [
    { icon: 'LayoutDashboard', label: 'Tổng quan', href: '/nurse' },
    { icon: 'UserPlus', label: 'Tiếp nhận', href: '/nurse/tiep-nhan' },
    { icon: 'ListOrdered', label: 'Hàng đợi ED', href: '/nurse/hang-doi' },
    { icon: 'BedDouble', label: 'Giường ED', href: '/nurse/giuong' },
    { icon: 'Stethoscope', label: 'Bác sĩ', childItems: [{ label: 'Workspace bác sĩ', href: '/doctor' }, { label: 'Hỗ trợ AI & XAI', href: '/doctor/ho-tro-ai' }] },
    { icon: 'ChartNoAxesCombined', label: 'Quản lý khoa', childItems: [{ label: 'Dashboard quản lý', href: '/manager' }, { label: 'Giám sát cảnh báo', href: '/manager/canh-bao' }] }
  ] },
  { groupLabel: 'Quản trị & truy vết', items: [
    { icon: 'ShieldCheck', label: 'Quản trị hệ thống', childItems: [{ label: 'Dashboard admin', href: '/admin' }, { label: 'Người dùng & RBAC', href: '/admin/nguoi-dung' }, { label: 'Model AI', href: '/admin/mo-hinh-ai' }, { label: 'Audit log', href: '/admin/nhat-ky' }] },
    { icon: 'Settings2', label: 'Cài đặt', href: '/admin/cai-dat' }
  ] }
]
