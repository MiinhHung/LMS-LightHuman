'use client';

import React from 'react';
import { CourseListPage } from '@/components/course/CourseListPage';

const STEPS = [
  'Học lần lượt từng bài, từ trên xuống.',
  'Đọc xong thì bấm Đánh dấu hoàn thành. Bài có video tự hoàn thành khi bạn xem hết.',
  'Làm bài kiểm tra ở cuối để hoàn thành hội nhập.',
];

export default function OnboardingPage() {
  return (
    <CourseListPage
      programType="ONBOARDING"
      title="Hội nhập"
      description="Văn hóa làm việc, định hướng và quy định nội bộ của Light Human."
      emptyTitle="Chưa có chương trình hội nhập"
      emptyDescription="HR sẽ giao chương trình khi bạn bắt đầu làm việc."
    >
      <section aria-labelledby="how-title">
        <h2 id="how-title" className="text-[16px] font-semibold text-ink">
          Cách hoàn thành
        </h2>
        <ol className="mt-3 max-w-[68ch] list-decimal space-y-2 pl-5 text-[15px] text-muted">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
    </CourseListPage>
  );
}
