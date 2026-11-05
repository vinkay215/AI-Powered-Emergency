export const intakeStages = [
  {
    slug: 'dang-tiep-nhan',
    status: 'intake',
    label: 'Đang tiếp nhận',
    description: 'Đã tạo lượt cấp cứu, đang chờ nhập sinh hiệu và phân loại.'
  },
  {
    slug: 'cho-danh-gia',
    status: 'awaiting_review',
    label: 'Chờ đánh giá',
    description: 'Đã có đánh giá ban đầu, đang chờ xác nhận lâm sàng.'
  },
  {
    slug: 'dang-dieu-tri',
    status: 'in_treatment',
    label: 'Đang điều trị',
    description: 'Các lượt cấp cứu đang được theo dõi và điều trị.'
  },
  {
    slug: 'da-roi-ed',
    status: 'completed',
    label: 'Đã rời ED',
    description: 'Các lượt cấp cứu đã hoàn tất và có kết quả rời khoa.'
  }
] as const

export type IntakeStage = (typeof intakeStages)[number]
