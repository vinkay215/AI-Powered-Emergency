import { ShieldCheck, Stethoscope, UserCog, Users } from 'lucide-react'

export const staffGroups = [
  {
    role: 'doctor',
    slug: 'bac-si',
    label: 'Bác sĩ',
    icon: Stethoscope,
    description: 'Danh sách bác sĩ và tài khoản chuyên môn.'
  },
  {
    role: 'nurse',
    slug: 'dieu-duong',
    label: 'Điều dưỡng',
    icon: Users,
    description: 'Nhân sự tiếp nhận và chăm sóc tại khoa.'
  },
  {
    role: 'manager',
    slug: 'quan-ly',
    label: 'Quản lý khoa',
    icon: UserCog,
    description: 'Nhân sự quản lý và giám sát hoạt động khoa.'
  },
  {
    role: 'admin',
    slug: 'quan-tri',
    label: 'Quản trị viên',
    icon: ShieldCheck,
    description: 'Nhân sự quản trị tài khoản và hệ thống.'
  }
] as const
