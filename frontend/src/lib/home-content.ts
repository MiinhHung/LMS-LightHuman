/**
 * Copy of the public home page. Module names follow the seeded courses (backend/prisma/seed.ts);
 * update them here when those courses change. The page is open to visitors, so list topic names
 * only, never facts the module quizzes ask.
 */

export interface HomeSlide {
  id: string;
  /** short name on the slide switcher */
  tab: string;
  title: string;
  body: string;
  href: string;
  /** link text for signed-in viewers; visitors get the login button */
  action: string;
  /** 4:3 cut-paper illustration made in Canva; keep the three in one style */
  image: string;
  imageAlt: string;
  /** object-position of the picture */
  focus: string;
}

export const HOME_SLIDES: HomeSlide[] = [
  {
    id: 'onboarding',
    tab: 'Hội nhập',
    title: 'Hành trình hội nhập tại Light Human',
    body: 'Nắm rõ văn hóa làm việc, quy trình nội bộ và định hướng phát triển ngay trong tuần đầu tiên.',
    href: '/onboarding',
    action: 'Vào trang Hội nhập',
    image: '/images/home/hoi-nhap.webp',
    imageAlt:
      'Tranh cắt giấy: hai đồng nghiệp đứng ở cửa văn phòng chào một nhân viên mới',
    focus: '46% 50%',
  },
  {
    id: 'headhunter',
    tab: 'Headhunter',
    title: 'Đào tạo nghiệp vụ Headhunter thực chiến',
    body: 'Bài giảng chia theo từng buổi: từ tìm nguồn ứng viên, sơ vấn đến đồng hành cùng doanh nghiệp.',
    href: '/courses',
    action: 'Xem khóa học',
    image: '/images/home/headhunter.webp',
    imageAlt:
      'Tranh cắt giấy: một headhunter đeo tai nghe chọn ra một hồ sơ ứng viên',
    focus: '50% 50%',
  },
  {
    id: 'training',
    tab: 'Lớp Training',
    title: 'Lớp Training và thực hành cùng Mentor',
    body: 'Đăng ký lịch training trực tiếp, nhận góp ý từ Mentor và theo dõi tiến độ hoàn thành rõ ràng.',
    href: '/training-sessions',
    action: 'Xem lịch Training',
    image: '/images/home/lop-training.webp',
    imageAlt:
      'Tranh cắt giấy: Mentor đứng bên bảng hướng dẫn bốn học viên trong lớp',
    focus: '50% 50%',
  },
];

/** What each program covers, shown to visitors in place of their own courses. */
export const PROGRAM_TOPICS = {
  ONBOARDING: [
    'Câu chuyện thương hiệu và giá trị cốt lõi',
    'Sổ tay văn hóa và quy định làm việc',
    'Bài kiểm tra hội nhập',
  ],
  KNOWLEDGE: [
    'Tiếp nhận dự án tuyển dụng',
    'Lập kế hoạch tuyển dụng và tạo nguồn',
    'Sơ vấn và đánh giá',
    'Follow phỏng vấn và nhận việc',
    'Quản lý dữ liệu ứng viên',
  ],
};

export const ONBOARDING_STEPS = [
  {
    title: 'Làm quen văn hóa và quy định',
    body: 'Tìm hiểu sứ mệnh Light Human, nội quy làm việc, quyền lợi nhân sự và các công cụ nội bộ ngay ngày đầu.',
  },
  {
    title: 'Học bài giảng theo từng buổi',
    body: 'Nội dung chia rõ theo từng buổi học, kèm bài thực hành và bài kiểm tra ngắn để củng cố kiến thức.',
  },
  {
    title: 'Tham gia lớp Training cùng Mentor',
    body: 'Đăng ký lịch training trực tiếp, nộp bài thực hành và nhận góp ý từ Mentor phụ trách.',
  },
];
