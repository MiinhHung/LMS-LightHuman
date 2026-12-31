import {
  AssignmentType,
  CourseStatus,
  EmploymentStatus,
  LessonType,
  PrismaClient,
  ProgramType,
  QuestionType,
  RoleCode,
  SessionFormat,
  ShowAnswerPolicy,
  TrainingSessionStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { HEADHUNTER_LESSON_NOTES } from './headhunter-content';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Light Human LMS database...');

  // 1. Roles
  const roleDefinitions: Array<{
    code: RoleCode;
    name: string;
    description: string;
  }> = [
    {
      code: RoleCode.ADMIN,
      name: 'Quản trị viên hệ thống',
      description:
        'Toàn quyền quản trị hệ thống, cấu hình, phân quyền và nhật ký.',
    },
    {
      code: RoleCode.HR_ADMIN,
      name: 'HR / Training Admin',
      description:
        'Quản lý nhân viên, chương trình đào tạo, lớp training và báo cáo.',
    },
    {
      code: RoleCode.MENTOR,
      name: 'Mentor / Trainer',
      description:
        'Theo dõi học viên được phân công, chấm bài thực hành, tự luận và điểm danh.',
    },
    {
      code: RoleCode.LEARNER,
      name: 'Học viên / Nhân viên',
      description:
        'Học các chương trình được giao, làm kiểm tra và đăng ký lớp training.',
    },
  ];

  const rolesMap = new Map<RoleCode, string>();
  for (const r of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: r,
    });
    rolesMap.set(r.code, role.id);
  }

  // 2. Permissions
  const permissionList = [
    {
      code: 'users.manage',
      name: 'Quản lý nhân viên & tài khoản',
      module: 'users',
    },
    { code: 'roles.manage', name: 'Quản lý phân quyền', module: 'users' },
    {
      code: 'courses.manage',
      name: 'Quản lý chương trình, khóa học, bài giảng',
      module: 'courses',
    },
    {
      code: 'courses.assign',
      name: 'Giao khóa học cho nhân viên',
      module: 'courses',
    },
    {
      code: 'quizzes.manage',
      name: 'Quản lý ngân hàng câu hỏi & Quiz',
      module: 'quizzes',
    },
    {
      code: 'grading.review',
      name: 'Chấm bài tự luận & bài thực hành',
      module: 'grading',
    },
    {
      code: 'sessions.manage',
      name: 'Quản lý lớp Training & điểm danh',
      module: 'sessions',
    },
    {
      code: 'reports.view',
      name: 'Xem & xuất báo cáo đào tạo',
      module: 'reports',
    },
    {
      code: 'settings.manage',
      name: 'Cấu hình thông số hệ thống',
      module: 'settings',
    },
  ];

  for (const p of permissionList) {
    const perm = await prisma.permission.upsert({
      where: { code: p.code },
      update: { name: p.name, module: p.module },
      create: p,
    });
    const adminRoleId = rolesMap.get(RoleCode.ADMIN)!;
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: adminRoleId, permissionId: perm.id },
      },
      update: {},
      create: { roleId: adminRoleId, permissionId: perm.id },
    });
  }

  // 3. System settings (no hardcoded business thresholds)
  const defaultSettings = [
    {
      key: 'VIDEO_COMPLETION_PERCENT',
      value: '80',
      description:
        'Tỷ lệ phần trăm thời lượng video tối thiểu để đánh dấu hoàn thành bài học',
    },
    {
      key: 'PDF_REQUIRE_CONFIRM',
      value: 'true',
      description:
        'Yêu cầu học viên bấm xác nhận đã đọc hoàn thành tài liệu PDF',
    },
    {
      key: 'QUIZ_DEFAULT_PASSING_SCORE',
      value: '80',
      description: 'Điểm đạt mặc định (%) khi tạo bài kiểm tra mới',
    },
    {
      key: 'QUIZ_DEFAULT_MAX_ATTEMPTS',
      value: '3',
      description: 'Số lần làm bài kiểm tra mặc định',
    },
    {
      key: 'SESSION_CANCEL_HOURS_BEFORE',
      value: '24',
      description:
        'Số giờ tối thiểu trước khi lớp diễn ra mà học viên được phép hủy đăng ký',
    },
    {
      key: 'SESSION_WAITLIST_ENABLED',
      value: 'true',
      description:
        'Cho phép đăng ký vào danh sách chờ khi lớp Training đã đủ chỗ',
    },
  ];

  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 4. Departments
  const deptRecruitment = await prisma.department.upsert({
    where: { code: 'HEADHUNT' },
    update: {},
    create: {
      code: 'HEADHUNT',
      name: 'Tuyển dụng & Headhunt',
      description:
        'Khối tư vấn tuyển dụng chuyên sâu và tìm kiếm nhân sự cấp cao',
    },
  });

  const deptHr = await prisma.department.upsert({
    where: { code: 'HR_LD' },
    update: {},
    create: {
      code: 'HR_LD',
      name: 'Nhân sự & Đào tạo nội bộ',
      description:
        'Phụ trách onboarding, đào tạo và vận hành nguồn nhân lực Light Human',
    },
  });

  // 5. Users
  const createUser = async (params: {
    email: string;
    password: string;
    fullName: string;
    roleCodes: RoleCode[];
    employeeCode: string;
    departmentId: string;
    jobTitle: string;
    employmentStatus: EmploymentStatus;
    managerId?: string;
  }) => {
    const hash = await bcrypt.hash(params.password, 10);
    const user = await prisma.user.upsert({
      where: { email: params.email },
      update: { fullName: params.fullName, isActive: true },
      create: {
        email: params.email,
        passwordHash: hash,
        fullName: params.fullName,
        isActive: true,
      },
    });

    for (const rc of params.roleCodes) {
      const roleId = rolesMap.get(rc)!;
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId } },
        update: {},
        create: { userId: user.id, roleId },
      });
    }

    await prisma.employeeProfile.upsert({
      where: { userId: user.id },
      update: {
        departmentId: params.departmentId,
        jobTitle: params.jobTitle,
        employmentStatus: params.employmentStatus,
        managerId: params.managerId ?? null,
      },
      create: {
        userId: user.id,
        employeeCode: params.employeeCode,
        departmentId: params.departmentId,
        jobTitle: params.jobTitle,
        employmentStatus: params.employmentStatus,
        managerId: params.managerId ?? null,
        hireDate: new Date('2026-06-01T09:00:00+07:00'),
      },
    });

    return user;
  };

  // One person runs the whole programme: system admin, HR/training admin and mentor.
  const adminUser = await createUser({
    email: 'admin@lighthuman.vn',
    password: 'Password@123',
    fullName: 'Quản trị đào tạo Light Human',
    roleCodes: [RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR],
    employeeCode: 'LH-001',
    departmentId: deptHr.id,
    jobTitle: 'Quản trị đào tạo & Mentor',
    employmentStatus: EmploymentStatus.ACTIVE,
  });

  // Databases seeded earlier have separate HR and Mentor accounts. Hand their mentees and
  // classes to the admin and deactivate them (kept, not deleted, so grading/audit history stays).
  const LEGACY_STAFF_EMAILS = ['thuy.hr@lighthuman.vn', 'mentor@lighthuman.vn'];
  const legacyStaff = await prisma.user.findMany({
    where: { email: { in: LEGACY_STAFF_EMAILS } },
    select: { id: true, email: true, isActive: true },
  });
  if (legacyStaff.length > 0) {
    const legacyIds = legacyStaff.map((u) => u.id);
    const mentees = await prisma.employeeProfile.updateMany({
      where: { managerId: { in: legacyIds } },
      data: { managerId: adminUser.id },
    });
    const sessions = await prisma.trainingSession.updateMany({
      where: { trainerId: { in: legacyIds } },
      data: { trainerId: adminUser.id },
    });
    await prisma.user.updateMany({
      where: { id: { in: legacyIds } },
      data: { isActive: false },
    });
    console.log(
      `Merged ${legacyStaff.map((u) => u.email).join(', ')} into admin: ${mentees.count} mentees and ${sessions.count} sessions reassigned, accounts deactivated`,
    );
  }

  const learner1 = await createUser({
    email: 'hocvien1@lighthuman.vn',
    password: 'Password@123',
    fullName: 'Nguyễn Thảo Vy',
    roleCodes: [RoleCode.LEARNER],
    employeeCode: 'LH-101',
    departmentId: deptRecruitment.id,
    jobTitle: 'Thực tập sinh Tuyển dụng',
    employmentStatus: EmploymentStatus.INTERN,
    managerId: adminUser.id,
  });

  const learner2 = await createUser({
    email: 'hocvien2@lighthuman.vn',
    password: 'Password@123',
    fullName: 'Trần Quốc Bảo',
    roleCodes: [RoleCode.LEARNER],
    employeeCode: 'LH-102',
    departmentId: deptRecruitment.id,
    jobTitle: 'Chuyên viên Tuyển dụng Junior',
    employmentStatus: EmploymentStatus.PROBATION,
    managerId: adminUser.id,
  });

  // 6. Program 1: Hội nhập văn hóa doanh nghiệp
  const onboardingProgram = await prisma.learningProgram.upsert({
    where: { slug: 'hoi-nhap-van-hoa-light-human' },
    update: {},
    create: {
      title: 'Hội nhập văn hóa doanh nghiệp Light Human',
      slug: 'hoi-nhap-van-hoa-light-human',
      description:
        'Chương trình bắt buộc dành cho nhân viên mới tìm hiểu về sứ mệnh, giá trị cốt lõi, môi trường làm việc và quy định nội bộ Light Human.',
      type: ProgramType.ONBOARDING,
      isPublished: true,
      sortOrder: 1,
    },
  });

  const onboardingCourse = await prisma.course.upsert({
    where: { slug: 'van-hoa-va-quy-dinh-noi-bo-light-human' },
    update: {},
    create: {
      programId: onboardingProgram.id,
      title: 'Văn hóa doanh nghiệp & Định hướng nhân sự mới',
      slug: 'van-hoa-va-quy-dinh-noi-bo-light-human',
      description:
        'Giới thiệu tổng quan Light Human, quy tắc ứng xử, văn hóa làm việc và quyền lợi nhân sự.',
      objectives:
        'Giúp nhân viên mới nắm vững giá trị cốt lõi, nội quy công ty và quy trình phối hợp trong tuần đầu nhận việc.',
      targetAudience: 'Nhân viên mới & Thực tập sinh',
      category: 'Hội nhập văn hóa',
      estimatedMinutes: 60,
      isMandatory: true,
      status: CourseStatus.PUBLISHED,
      sortOrder: 1,
    },
  });

  const existingOnbModules = await prisma.module.count({
    where: { courseId: onboardingCourse.id },
  });

  if (existingOnbModules === 0) {
    const onbMod1 = await prisma.module.create({
      data: {
        courseId: onboardingCourse.id,
        title: 'Phần 1: Tổng quan Light Human & Giá trị cốt lõi',
        description:
          'Admin sẽ upload video giới thiệu và sổ tay nhân viên PDF tại mục Quản trị nội dung.',
        orderIndex: 1,
        isMandatory: true,
        requireLessonsBeforeQuiz: true,
        unlockNextOnPass: false,
      },
    });

    await prisma.lesson.createMany({
      data: [
        {
          moduleId: onbMod1.id,
          title: 'Video chào mừng & Câu chuyện thương hiệu Light Human',
          description:
            'Xem hết tối thiểu theo ngưỡng cấu hình của Admin để ghi nhận tiến độ.',
          type: LessonType.VIDEO,
          estimatedMinutes: 15,
          orderIndex: 1,
          isMandatory: true,
          isPublished: true,
        },
        {
          moduleId: onbMod1.id,
          title: 'Tài liệu Sổ tay Văn hóa & Quy định làm việc (PDF)',
          description:
            'Mở và đọc toàn bộ nội dung sổ tay, sau đó bấm xác nhận hoàn thành.',
          type: LessonType.PDF,
          estimatedMinutes: 20,
          orderIndex: 2,
          isMandatory: true,
          isPublished: true,
          allowDownload: true,
        },
      ],
    });

    const onbQuiz = await prisma.quiz.create({
      data: {
        moduleId: onbMod1.id,
        programId: onboardingProgram.id,
        title: 'Bài kiểm tra Hội nhập văn hóa doanh nghiệp',
        description:
          'Đánh giá mức độ nắm bắt văn hóa và quy định làm việc tại Light Human.',
        passingScore: 80,
        timeLimitMinutes: 15,
        maxAttempts: 3,
        showAnswerPolicy: ShowAnswerPolicy.AFTER_SUBMIT,
        isMandatory: true,
        isPublished: true,
      },
    });

    await prisma.question.create({
      data: {
        quizId: onbQuiz.id,
        type: QuestionType.SINGLE_CHOICE,
        content:
          'Mục tiêu chính của chương trình Hội nhập văn hóa doanh nghiệp tại Light Human là gì?',
        explanation:
          'Chương trình giúp nhân viên mới hiểu rõ văn hóa, môi trường, định hướng và quy định làm việc trước hoặc trong giai đoạn onboarding.',
        points: 1,
        orderIndex: 1,
        options: {
          create: [
            {
              content:
                'Hiểu về Light Human, văn hóa, môi trường, định hướng và quy định làm việc nội bộ',
              isCorrect: true,
              orderIndex: 1,
            },
            {
              content: 'Chỉ dùng để chấm công hàng ngày',
              isCorrect: false,
              orderIndex: 2,
            },
            {
              content: 'Thay thế toàn bộ đào tạo chuyên môn Headhunter',
              isCorrect: false,
              orderIndex: 3,
            },
          ],
        },
      },
    });
  }

  // 7. Program 2: Training kiến thức chuyên môn (Headhunter 2026.06.08)
  const knowledgeProgram = await prisma.learningProgram.upsert({
    where: { slug: 'training-kien-thuc-chuyen-mon' },
    update: {},
    create: {
      title: 'Training kiến thức chuyên môn',
      slug: 'training-kien-thuc-chuyen-mon',
      description:
        'Chương trình đào tạo chuyên môn theo lộ trình khóa học, module, bài giảng Video/PDF và kiểm tra bắt buộc sau từng module.',
      type: ProgramType.KNOWLEDGE,
      isPublished: true,
      sortOrder: 2,
    },
  });

  const headhunterCourse = await prisma.course.upsert({
    where: { slug: 'quy-trinh-dao-tao-tuyen-dung-headhunter-2026' },
    update: {},
    create: {
      programId: knowledgeProgram.id,
      title: 'Quy trình Đào tạo Tuyển dụng Headhunter (Phiên bản 2026.06.08)',
      slug: 'quy-trinh-dao-tao-tuyen-dung-headhunter-2026',
      description:
        'Khung đào tạo chuyên môn chuẩn từ tài liệu nội bộ Light Human: Tổng quan nghề Headhunt, tiếp nhận dự án, tạo nguồn, Call Screen, Follow phỏng vấn đến hết thử việc và quản lý Talent Pool.',
      objectives:
        'Trang bị quy trình chuẩn 5 bước và kỹ năng thực chiến để nhân sự tuyển dụng mới có thể tự phụ trách dự án dưới sự hướng dẫn của Mentor.',
      targetAudience: 'Thực tập sinh & Chuyên viên Tuyển dụng / Headhunter',
      category: 'Tuyển dụng & Headhunt',
      estimatedMinutes: 360,
      isMandatory: true,
      status: CourseStatus.PUBLISHED,
      sortOrder: 1,
    },
  });

  const existingHhModules = await prisma.module.count({
    where: { courseId: headhunterCourse.id },
  });

  if (existingHhModules === 0) {
    const moduleSpecs = [
      {
        title: 'Giai đoạn tổng quan: Nghề Tuyển dụng & Headhunt',
        description:
          'Buổi 1: Tổng quan về Headhunt và Công ty Light Human. Buổi 2: Tổng quan quy trình khi nhận dự án tuyển dụng.',
        objectives:
          'Phân biệt Headhunter và HR nội bộ; nắm được bức tranh tổng thể 4-6 bước của một dự án tuyển dụng.',
        lessons: [
          {
            title: 'Buổi 1: Tổng quan về Headhunt và Công ty Light Human',
            description:
              'Định nghĩa Headhunt, công việc cụ thể, phân biệt Headhunter & HR nội bộ, cơ hội/thách thức và định hướng tại Light Human. Tài liệu tham chiếu: LH_Buổi 1_Tổng quan về Headhunter và Công ty Light Human.',
            type: LessonType.VIDEO,
          },
          {
            title:
              'Buổi 2: Tổng quan quy trình khi nhận dự án tuyển dụng (PDF)',
            description:
              'Nhận & phân tích dự án, lập kế hoạch theo timeline, Sourcing đa kênh, Call Screen, Follow phỏng vấn và Follow nhận việc đến hết thử việc.',
            type: LessonType.PDF,
          },
        ],
        sampleQuestion:
          'Khi nhận một dự án tuyển dụng mới, trình tự tổng quan nào phản ánh đúng quy trình tại Light Human?',
        correctOpt:
          'Phân tích dự án/JD -> Lập kế hoạch & Sourcing -> Call Screen -> Follow phỏng vấn -> Follow nhận việc đến hết thử việc',
        wrongOpts: [
          'Đăng tin ngay lập tức rồi gửi toàn bộ CV nhận được cho khách hàng',
          'Chỉ gọi điện phỏng vấn khi khách hàng yêu cầu trực tiếp',
        ],
        assignment: {
          title:
            'Thực hành tổng quan: Phân tích quy trình tuyển dụng cho 1 vị trí thực tế',
          instructions:
            'Chọn 1 vị trí thực tế do Mentor giao, lập sơ đồ các bước triển khai từ khi nhận JD đến khi ứng viên qua thời gian bảo hành và trình bày trước Mentor.',
          evaluationCriteria:
            'Đủ các bước cốt lõi, xác định đúng điểm nghẽn có thể gặp.',
        },
      },
      {
        title: 'Module 1: Tiếp nhận dự án tuyển dụng',
        description:
          '1.1 Tìm hiểu JD · 1.2 Tìm hiểu doanh nghiệp · 1.3 Phân tích Keyword · 1.4 Brief Lead dự án · 1.5 Tạo JD Word/PDF · 1.6 Kick-off dự án.',
        objectives:
          'Hiểu đúng yêu cầu tuyển dụng trước khi bắt tay vào tìm kiếm ứng viên.',
        lessons: [
          {
            title:
              '1.1 - 1.3: Tìm hiểu JD, Doanh nghiệp & Tách Keyword tuyển dụng',
            description:
              'Phân biệt Must-have/Nice-to-have, research doanh nghiệp trong 10 phút và xác định selling point của Job.',
            type: LessonType.VIDEO,
          },
          {
            title:
              '1.4 - 1.6: Khai thác thông tin, Chuẩn hóa JD Word/PDF & Kick-off dự án',
            description:
              'Quy chuẩn gửi JD dạng Word/PDF (không gửi link website) và checklist kick-off cùng Lead dự án.',
            type: LessonType.PDF,
          },
        ],
        sampleQuestion:
          'Theo quy trình Module 1, khi tạo JD chia sẻ và lưu trữ, định dạng nào được khuyến nghị sử dụng?',
        correctOpt:
          'Tạo JD chuẩn hóa dưới dạng file Word hoặc PDF, không gửi dưới dạng link website',
        wrongOpts: [
          'Luôn gửi nguyên link website gốc của khách hàng cho ứng viên',
          'Chỉ nhắn tin tóm tắt tên vị trí qua chat',
        ],
        assignment: {
          title:
            'Thực hành Module 1: Phân tích 5 JD, Research doanh nghiệp 10 phút & Role-play Kick-off',
          instructions:
            '1) Phân tích 5 JD khác nhau (Must-have, Nice-to-have, technical/title/skill/industry keywords, chân dung UV). 2) Research 1 doanh nghiệp trong 10 phút: Company Overview, Selling Point, Candidate Attraction Point. 3) Role-play Kick-off dự án với đồng nghiệp hoặc Mentor.',
          evaluationCriteria:
            'Tách đúng từ khóa, chỉ ra được Employer Branding và checklist đầy đủ thông tin Kick-off.',
        },
      },
      {
        title: 'Module 2: Lập kế hoạch tuyển dụng & Tạo nguồn',
        description:
          '2.1 Talent Acquisition (kênh tuyển dụng, viết 3 loại content, thiết kế poster nguyên tắc 5 giây, khung giờ đăng) · 2.2 Talent Sourcing (Boolean Search, LinkedIn, Facebook, Threads).',
        objectives:
          'Xây dựng kế hoạch tuyển dụng bài bản và biết cách tìm đúng ứng viên mục tiêu.',
        lessons: [
          {
            title:
              '2.1: Talent Acquisition — Content, Poster chuẩn 5 giây & Khung giờ đăng',
            description:
              'Kênh LinkedIn/Facebook/Threads/TikTok/CV Database, 3 loại content tuyển dụng, thiết kế Poster (nguyên tắc 5 giây), khung giờ vàng (Social 09h-10h & 20h-22h; LinkedIn 09h-10h & 14h-15h) và Mẫu_Cập nhật bài đăng.',
            type: LessonType.VIDEO,
          },
          {
            title:
              '2.2: Talent Sourcing — LinkedIn Boolean Search & Đa kênh (PDF)',
            description:
              'Boolean Search, nuôi nick FB/Threads/TikTok, tham khảo "Better you_Xây dựng LinkedIn cho người mới bắt đầu". Chỉ tiêu: 100-150 kết nối LinkedIn mới/tuần & 3-5 acc Facebook.',
            type: LessonType.PDF,
          },
        ],
        sampleQuestion:
          'Khung giờ đăng bài ưu tiên trên LinkedIn được nêu trong tài liệu đào tạo Light Human là khung giờ nào?',
        correctOpt: '09:00-10:00 và 14:00-15:00',
        wrongOpts: ['23:00-01:00', '12:00-13:00 và 22:00-23:30'],
        assignment: {
          title:
            'Thực hành Module 2: Viết 3 loại Content cho 4-5 JD & Thiết kế Poster Canva/AI',
          instructions:
            'Nhận 4-5 JD (chia tỷ lệ Mass/Hunt), viết đủ 3 loại content (dài, ngắn, 2 dòng/story/reels) và thiết kế Poster tuyển dụng theo nguyên tắc 5 giây bằng Canva / Canva AI / ChatGPT / Gemini.',
          evaluationCriteria:
            'Content đúng ngữ cảnh kênh, không vi phạm tiêu chuẩn cộng đồng; Poster nhìn 5 giây hiểu ngay vị trí, thu nhập, địa điểm.',
        },
      },
      {
        title: 'Module 3: Quy trình sơ vấn (Call Screen) & Đánh giá',
        description:
          '3.1 Screen CV nhanh 2-3 phút · 3.2 Quy trình Call Screen (Mass <10p, Hunt 15-20p) · 3.3 Đánh giá ứng viên · 3.4 Hẹn phỏng vấn.',
        objectives:
          'Đánh giá nhanh, chính xác ứng viên trước khi gửi hồ sơ cho khách hàng.',
        lessons: [
          {
            title: '3.1 - 3.2: Screen CV nhanh & Cấu trúc cuộc gọi Call Screen',
            description:
              'Cấu trúc 5 phần: Giới thiệu -> Khai thác -> Chia sẻ Job/Lương -> Xác nhận lịch PV -> Kết thúc.',
            type: LessonType.VIDEO,
          },
          {
            title:
              '3.3 - 3.4: Chuẩn hóa Đánh giá ứng viên & Đặt lịch phỏng vấn (PDF)',
            description:
              'Ứng dụng AI tóm tắt & chuẩn hóa đánh giá theo "Mẫu_Đánh giá ứng viên", gửi đầy đủ thông tin PV (địa điểm, form online, người liên hệ, dress code).',
            type: LessonType.PDF,
          },
        ],
        sampleQuestion:
          'Trong quy trình Call Screen, khi nào Recruiter nên hỏi mức lương mong muốn và ngày có thể onboard?',
        correctOpt:
          'Hỏi mức lương mong muốn và ngày có thể onboard trước khi chia sẻ chi tiết lương thưởng/phúc lợi của Job',
        wrongOpts: [
          'Chờ đến sau khi ứng viên nhận offer từ khách hàng',
          'Không cần hỏi trong cuộc gọi sơ vấn ban đầu',
        ],
        assignment: {
          title:
            'Thực hành Module 3: Screen 10 CV & Role-play Call Screen với Mentor',
          instructions:
            'Nộp file báo cáo đánh giá 10 CV (tỷ lệ phù hợp & lý do loại) kèm link/bản ghi âm role-play Call Screen.',
          evaluationCriteria:
            'Đủ cấu trúc Call Screen, kiểm soát thời lượng Mass <10p / Hunt 15-20p.',
        },
      },
      {
        title: 'Module 4: Follow phỏng vấn & Nhận việc',
        description:
          '4.1 Gửi mail & nhắc lịch · 4.2 Thông báo kết quả trong 24h · 4.3 Nhắc lịch nhận việc · 4.4 Follow qua 4 mốc D3/W1/M1/Hết thử việc.',
        objectives:
          'Quản lý ứng viên xuyên suốt từ lúc phỏng vấn đến khi hoàn thành thời gian bảo hành.',
        lessons: [
          {
            title:
              '4.1 - 4.4: Follow phỏng vấn, Offer & Chăm sóc đến hết thử việc',
            description:
              'Quy trình nhắc lịch trước 1 ngày & sáng ngày PV, phản hồi kết quả trong 24h và 4 mốc follow onboarding.',
            type: LessonType.VIDEO,
          },
        ],
        sampleQuestion:
          'Theo tài liệu Module 4, quy trình follow ứng viên của Headhunter chính thức kết thúc vào thời điểm nào?',
        correctOpt:
          'Khi ứng viên hoàn thành hết thử việc / hết thời hạn bảo hành',
        wrongOpts: [
          'Ngay sau khi ứng viên ký thư mời nhận việc (Offer)',
          'Ngay sau vòng phỏng vấn đầu tiên',
        ],
      },
      {
        title: 'Module 5: Quản lý dữ liệu ứng viên (Talent Pool)',
        description:
          'Phân loại & gắn Tag ứng viên trên Zalo, quản lý Database tránh trùng lặp, cập nhật Portal realtime.',
        objectives:
          'Xây dựng Talent Pool cá nhân — tài sản dài hạn của mỗi Recruiter.',
        lessons: [
          {
            title:
              'Quy chuẩn gắn Tag Zalo, Portal realtime & Quản trị Talent Pool (PDF)',
            description:
              'Gắn Tag Zalo (VD: COL Q11/Nguyễn Văn A/Hẹn PV 10h 9/6/033333888), cập nhật hằng ngày theo realtime trên "LH_Hệ thống portal" và "Mẫu_File lưu trữ thông tin ứng viên".',
            type: LessonType.PDF,
          },
        ],
        sampleQuestion:
          'Cú pháp ví dụ gắn Tag ứng viên trên Zalo trong tài liệu Module 5 giúp quản lý thông tin nào?',
        correctOpt:
          'Mã dự án/khu vực, Họ tên, Trạng thái lịch hẹn PV và Số điện thoại (VD: COL Q11/Nguyễn Văn A/Hẹn PV 10h 9/6/033333888)',
        wrongOpts: [
          'Chỉ lưu biệt danh ngắn gọn không cần trạng thái',
          'Không sử dụng tag để tránh lộ dữ liệu',
        ],
        assignment: {
          title:
            'Thực hành Module 5: Xây dựng Talent Pool & Cập nhật Portal theo mẫu chuẩn',
          instructions:
            'Nộp ảnh chụp/link file lưu trữ thông tin ứng viên theo "Mẫu_File lưu trữ thông tin ứng viên" kèm minh chứng gắn Tag Zalo đúng quy chuẩn.',
          evaluationCriteria:
            'Không trùng lặp dữ liệu, đầy đủ trường thông tin và tag đúng cú pháp.',
        },
      },
    ];

    for (let i = 0; i < moduleSpecs.length; i++) {
      const spec = moduleSpecs[i];
      const mod = await prisma.module.create({
        data: {
          courseId: headhunterCourse.id,
          title: spec.title,
          description: spec.description,
          objectives: spec.objectives,
          orderIndex: i + 1,
          isMandatory: true,
          requireLessonsBeforeQuiz: true,
          unlockNextOnPass: i > 0,
        },
      });

      for (let j = 0; j < spec.lessons.length; j++) {
        const l = spec.lessons[j];
        await prisma.lesson.create({
          data: {
            moduleId: mod.id,
            title: l.title,
            description: l.description,
            type: l.type,
            estimatedMinutes: 20,
            orderIndex: j + 1,
            isMandatory: true,
            isPublished: true,
            allowDownload: l.type === LessonType.PDF,
          },
        });
      }

      const quiz = await prisma.quiz.create({
        data: {
          moduleId: mod.id,
          title: `Kiểm tra: ${spec.title}`,
          description:
            'Bài kiểm tra kiến thức bắt buộc sau khi hoàn thành các bài giảng trong module.',
          passingScore: 80,
          timeLimitMinutes: 15,
          maxAttempts: 3,
          shuffleQuestions: true,
          shuffleOptions: true,
          showAnswerPolicy: ShowAnswerPolicy.AFTER_SUBMIT,
          isMandatory: true,
          isPublished: true,
        },
      });

      await prisma.question.create({
        data: {
          quizId: quiz.id,
          category: 'Headhunter 2026',
          type: QuestionType.SINGLE_CHOICE,
          content: spec.sampleQuestion,
          points: 1,
          orderIndex: 1,
          options: {
            create: [
              { content: spec.correctOpt, isCorrect: true, orderIndex: 1 },
              ...spec.wrongOpts.map((w, idx) => ({
                content: w,
                isCorrect: false,
                orderIndex: idx + 2,
              })),
            ],
          },
        },
      });

      if (spec.assignment) {
        await prisma.assignment.create({
          data: {
            moduleId: mod.id,
            title: spec.assignment.title,
            instructions: spec.assignment.instructions,
            evaluationCriteria: spec.assignment.evaluationCriteria,
            maxScore: 100,
            isMandatory: false,
            allowedFileTypes: [
              '.pdf',
              '.doc',
              '.docx',
              '.xlsx',
              '.png',
              '.jpg',
            ],
          },
        });
      }
    }
  }

  // Sync full lesson notes transcribed from the 2026.06.08 PDF (idempotent, matched by lesson title)
  const hhLessons = await prisma.lesson.findMany({
    where: { module: { courseId: headhunterCourse.id } },
    select: { id: true, title: true },
  });
  let notesSynced = 0;
  for (const lesson of hhLessons) {
    const notes = HEADHUNTER_LESSON_NOTES[lesson.title];
    if (notes) {
      await prisma.lesson.update({
        where: { id: lesson.id },
        data: { description: notes.trim() },
      });
      notesSynced++;
    }
  }
  console.log(
    `Synced PDF lesson notes for ${notesSynced}/${hhLessons.length} Headhunter lessons`,
  );

  // Sync full KPI templates from 2026.06.08 document (idempotent by courseId + stageName + metricName)
  const kpiItems = [
    // Tuần 1-2: Nền tảng
    {
      stageName: 'Tuần 1-2: Nền tảng',
      metricName: 'Hiểu quy trình tuyển dụng',
      targetValue: 'Trình bày được 4 bước chính',
      unit: 'bước',
      description: 'Không đọc tài liệu',
      sortOrder: 1,
    },
    {
      stageName: 'Tuần 1-2: Nền tảng',
      metricName: 'Phân tích JD',
      targetValue: '5 JD đã phân tích',
      unit: 'JD',
      description: 'Xác định keyword & chân dung UV',
      sortOrder: 2,
    },
    {
      stageName: 'Tuần 1-2: Nền tảng',
      metricName: 'Viết Content tuyển dụng',
      targetValue: '5 JD × 3 loại',
      unit: 'bài viết',
      description: 'Mass + Hunt',
      sortOrder: 3,
    },
    {
      stageName: 'Tuần 1-2: Nền tảng',
      metricName: 'Tìm ứng viên',
      targetValue: 'Cách tạo nguồn',
      unit: 'kênh',
      description: 'LinkedIn / Social',
      sortOrder: 4,
    },
    {
      stageName: 'Tuần 1-2: Nền tảng',
      metricName: 'Screen CV',
      targetValue: 'Kỹ năng screen nhanh 2-3 phút',
      unit: 'CV',
      description: 'Ghi chú lý do pass/fail',
      sortOrder: 5,
    },
    {
      stageName: 'Tuần 1-2: Nền tảng',
      metricName: 'Call Screen',
      targetValue: 'Chốt được ứng viên phỏng vấn',
      unit: 'cuộc gọi',
      description: 'Có ghi âm hoặc role-play đánh giá',
      sortOrder: 6,
    },
    // Tuần 3-4: Thực chiến
    {
      stageName: 'Tuần 3-4: Thực chiến',
      metricName: 'Tự phụ trách dự án',
      targetValue: '1-2 dự án (ưu tiên có Hunt)',
      unit: 'dự án',
      description: 'Dưới sự giám sát của Mentor',
      sortOrder: 7,
    },
    {
      stageName: 'Tuần 3-4: Thực chiến',
      metricName: 'CV gửi khách hàng (Tuần 3-4)',
      targetValue: null,
      unit: 'CV chất lượng',
      description: 'Được Mentor duyệt — HR/Mentor cấu hình ngưỡng tối thiểu',
      sortOrder: 8,
    },
    {
      stageName: 'Tuần 3-4: Thực chiến',
      metricName: 'Ứng viên tham gia phỏng vấn (Tuần 3-4)',
      targetValue: null,
      unit: 'ứng viên',
      description: 'HR/Mentor cấu hình ngưỡng tối thiểu',
      sortOrder: 9,
    },
    {
      stageName: 'Tuần 3-4: Thực chiến',
      metricName: 'Follow onboarding',
      targetValue: '100% ứng viên được follow đủ 4 mốc',
      unit: '%',
      description: 'D3 / W1 / M1 / hết thử việc',
      sortOrder: 10,
    },
    {
      stageName: 'Tuần 3-4: Thực chiến',
      metricName: 'Talent Pool cá nhân',
      targetValue: '100 ứng viên có đầy đủ thông tin',
      unit: 'ứng viên',
      description: 'Gắn tag & ghi chú đầy đủ',
      sortOrder: 11,
    },
    {
      stageName: 'Tuần 3-4: Thực chiến',
      metricName: 'LinkedIn connections mới (4 tuần)',
      targetValue: '250-300',
      unit: 'kết nối',
      description: 'Trong 4 tuần thực tập',
      sortOrder: 12,
    },
    // Điều kiện hoàn thành chương trình (HR cấu hình)
    {
      stageName: 'Điều kiện hoàn thành chương trình',
      metricName: 'CV được xử lý (screen + ghi chú)',
      targetValue: null,
      unit: 'CV',
      description: 'Tối thiểu … CV (HR/Mentor cấu hình theo đợt thực tập)',
      sortOrder: 13,
    },
    {
      stageName: 'Điều kiện hoàn thành chương trình',
      metricName: 'Cuộc Call Screen thực tế',
      targetValue: null,
      unit: 'cuộc gọi',
      description: 'Tỷ lệ chốt qua call, talktime, bố cục call screen',
      sortOrder: 14,
    },
    {
      stageName: 'Điều kiện hoàn thành chương trình',
      metricName: 'CV gửi khách hàng tối thiểu',
      targetValue: null,
      unit: 'CV',
      description: 'Tối thiểu … CV (HR/Mentor cấu hình theo đợt thực tập)',
      sortOrder: 15,
    },
    {
      stageName: 'Điều kiện hoàn thành chương trình',
      metricName: 'Ứng viên tham gia phỏng vấn tối thiểu',
      targetValue: null,
      unit: 'người',
      description: 'Tối thiểu … người (HR/Mentor cấu hình theo đợt thực tập)',
      sortOrder: 16,
    },
    {
      stageName: 'Điều kiện hoàn thành chương trình',
      metricName: 'Ứng viên nhận việc',
      targetValue: null,
      unit: 'người',
      description: '… người (HR/Mentor cấu hình theo đợt thực tập)',
      sortOrder: 17,
    },
    {
      stageName: 'Điều kiện hoàn thành chương trình',
      metricName: 'Talent Pool cá nhân (tối thiểu)',
      targetValue: null,
      unit: 'profiles',
      description:
        'Tối thiểu … profiles (HR/Mentor cấu hình theo đợt thực tập)',
      sortOrder: 18,
    },
    // KPI theo từng giai đoạn (Đề xuất)
    {
      stageName: 'KPI theo từng giai đoạn (Đề xuất)',
      metricName: 'Content (Đăng bài)',
      targetValue: 'Reach 500+/post; >=5% engagement rate',
      unit: 'chỉ số',
      description: 'Reach, Engagement, Số CV nhận được',
      sortOrder: 19,
    },
    {
      stageName: 'KPI theo từng giai đoạn (Đề xuất)',
      metricName: 'CV (Database)',
      targetValue: '>=30% CV screen đạt yêu cầu call',
      unit: '%',
      description: 'Số lượng CV, Chất lượng CV (pass rate)',
      sortOrder: 20,
    },
    {
      stageName: 'KPI theo từng giai đoạn (Đề xuất)',
      metricName: 'Call Screen (Chuyển đổi)',
      targetValue: '>=40% call tiến vào vòng submit CV',
      unit: '%',
      description: 'Tỷ lệ đạt (pass), Tỷ lệ fail, Lý do fail',
      sortOrder: 21,
    },
    {
      stageName: 'KPI theo từng giai đoạn (Đề xuất)',
      metricName: 'Interview',
      targetValue: '>=80% UV được hẹn PV thực sự đến',
      unit: '%',
      description: 'Tỷ lệ ứng viên tham gia PV, Tỷ lệ pass PV',
      sortOrder: 22,
    },
    {
      stageName: 'KPI theo từng giai đoạn (Đề xuất)',
      metricName: 'Offer',
      targetValue: '>=70% UV nhận offer chấp nhận',
      unit: '%',
      description: 'Tỷ lệ offer, Tỷ lệ accept offer',
      sortOrder: 23,
    },
    {
      stageName: 'KPI theo từng giai đoạn (Đề xuất)',
      metricName: 'Onboard',
      targetValue: '>=85% UV nhận việc hoàn thành thử việc',
      unit: '%',
      description: 'Tỷ lệ đi làm, Tỷ lệ qua thử việc',
      sortOrder: 24,
    },
  ];

  const existingKpis = await prisma.kpiTemplate.findMany({
    where: { courseId: headhunterCourse.id },
  });
  for (const item of kpiItems) {
    const found = existingKpis.find(
      (k) => k.stageName === item.stageName && k.metricName === item.metricName,
    );
    if (!found) {
      await prisma.kpiTemplate.create({
        data: { courseId: headhunterCourse.id, ...item },
      });
    }
  }

  // Sync missing practical assignments on Module 2 and Module 5 if modules already existed
  const hhModules = await prisma.module.findMany({
    where: { courseId: headhunterCourse.id },
    include: { assignments: true },
  });
  const mod2 = hhModules.find((m) => m.title.startsWith('Module 2:'));
  if (mod2 && mod2.assignments.length === 0) {
    await prisma.assignment.create({
      data: {
        moduleId: mod2.id,
        title:
          'Thực hành Module 2: Viết 3 loại Content cho 4-5 JD & Thiết kế Poster Canva/AI',
        instructions:
          'Nhận 4-5 JD (chia tỷ lệ Mass/Hunt), viết đủ 3 loại content (dài, ngắn, 2 dòng/story/reels) và thiết kế Poster tuyển dụng theo nguyên tắc 5 giây bằng Canva / Canva AI / ChatGPT / Gemini.',
        evaluationCriteria:
          'Content đúng ngữ cảnh kênh, không vi phạm tiêu chuẩn cộng đồng; Poster nhìn 5 giây hiểu ngay vị trí, thu nhập, địa điểm.',
        maxScore: 100,
        isMandatory: false,
        allowedFileTypes: ['.pdf', '.doc', '.docx', '.xlsx', '.png', '.jpg'],
      },
    });
  }
  const mod5 = hhModules.find((m) => m.title.startsWith('Module 5:'));
  if (mod5 && mod5.assignments.length === 0) {
    await prisma.assignment.create({
      data: {
        moduleId: mod5.id,
        title:
          'Thực hành Module 5: Xây dựng Talent Pool & Cập nhật Portal theo mẫu chuẩn',
        instructions:
          'Nộp ảnh chụp/link file lưu trữ thông tin ứng viên theo "Mẫu_File lưu trữ thông tin ứng viên" kèm minh chứng gắn Tag Zalo đúng quy chuẩn.',
        evaluationCriteria:
          'Không trùng lặp dữ liệu, đầy đủ trường thông tin và tag đúng cú pháp.',
        maxScore: 100,
        isMandatory: false,
        allowedFileTypes: ['.pdf', '.doc', '.docx', '.xlsx', '.png', '.jpg'],
      },
    });
  }

  // 8. Assign courses to learners
  const deadline30d = new Date();
  deadline30d.setDate(deadline30d.getDate() + 30);

  for (const l of [learner1, learner2]) {
    await prisma.courseAssignment.upsert({
      where: {
        courseId_userId: { courseId: onboardingCourse.id, userId: l.id },
      },
      update: {},
      create: {
        courseId: onboardingCourse.id,
        userId: l.id,
        assignedById: adminUser.id,
        assignmentType: AssignmentType.MANDATORY,
        deadline: deadline30d,
      },
    });
    await prisma.courseAssignment.upsert({
      where: {
        courseId_userId: { courseId: headhunterCourse.id, userId: l.id },
      },
      update: {},
      create: {
        courseId: headhunterCourse.id,
        userId: l.id,
        assignedById: adminUser.id,
        assignmentType: AssignmentType.MANDATORY,
        deadline: deadline30d,
      },
    });
  }

  // 9. Sample Training Sessions (Phân hệ 3)
  const existingSessions = await prisma.trainingSession.count();
  if (existingSessions === 0) {
    const in3Days = new Date();
    in3Days.setDate(in3Days.getDate() + 3);
    const in10Days = new Date();
    in10Days.setDate(in10Days.getDate() + 10);

    const session1 = await prisma.trainingSession.create({
      data: {
        title: 'Workshop Kỹ năng Call Screen & Chốt lịch phỏng vấn thực chiến',
        topic: 'Kỹ năng Call Screen',
        description:
          'Thực hành role-play trực tiếp tình huống gọi sơ vấn ứng viên Hunt và xử lý từ chối mức lương.',
        objectives: 'Nâng tỷ lệ chốt lịch phỏng vấn sau Call Screen.',
        targetAudience: 'Nhân viên tuyển dụng & Thực tập sinh',
        trainerId: adminUser.id,
        sessionDate: in3Days,
        startTime: '14:00',
        endTime: '16:00',
        format: SessionFormat.OFFLINE,
        locationOrLink: 'Phòng họp Light Human — Tầng 5',
        capacity: 20,
        requireApproval: false,
        registrationDeadline: in3Days,
        status: TrainingSessionStatus.OPEN,
      },
    });

    await prisma.trainingSession.create({
      data: {
        title: 'LinkedIn Boolean Search & Xây dựng thương hiệu Recruiter',
        topic: 'Talent Sourcing',
        description:
          'Hướng dẫn lọc ứng viên IT/Mid-Senior bằng Boolean Search và tối ưu hồ sơ LinkedIn cá nhân.',
        objectives: 'Tăng hiệu suất tìm nguồn chất lượng cao trên LinkedIn.',
        targetAudience: 'Toàn thể khối Tuyển dụng',
        trainerId: adminUser.id,
        sessionDate: in10Days,
        startTime: '09:30',
        endTime: '11:30',
        format: SessionFormat.ONLINE,
        locationOrLink: 'https://meet.google.com/lighthuman-training-room',
        capacity: 40,
        requireApproval: false,
        registrationDeadline: in10Days,
        status: TrainingSessionStatus.OPEN,
      },
    });

    await prisma.trainingRegistration.create({
      data: {
        sessionId: session1.id,
        userId: learner1.id,
      },
    });
  }

  console.log('Seed completed successfully. Demo accounts:');
  console.log(
    '- Admin (Admin + HR + Mentor): admin@lighthuman.vn / Password@123',
  );
  console.log('- Learner: hocvien1@lighthuman.vn / Password@123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
