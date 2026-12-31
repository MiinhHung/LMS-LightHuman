'use client';

import React from 'react';
import { CourseListPage } from '@/components/course/CourseListPage';

export default function CoursesPage() {
  return (
    <CourseListPage
      programType="KNOWLEDGE"
      title="Khóa học"
      description="Lộ trình nghiệp vụ Headhunter và các khóa kỹ năng."
      emptyTitle="Chưa có khóa học nào"
      emptyDescription="Khóa chuyên môn hiện ở đây khi HR giao cho bạn."
    />
  );
}
