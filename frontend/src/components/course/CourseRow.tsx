import React from 'react';
import { ListRow, ProgressCount } from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { deadlineLabel } from '@/lib/dates';
import type { MyCourse } from './my-courses';

/** One assigned course. Only a finished or late course needs a badge; the bar says the rest. */
export function CourseRow({ course }: { course: MyCourse }) {
  return (
    <ListRow
      href={`/courses/${course.id}`}
      title={course.title}
      meta={
        course.next || (course.deadline && !course.completed) ? (
          <>
            {course.next && <span>Tiếp theo: {course.next.title}</span>}
            {course.deadline && !course.completed && (
              <span className={course.overdue ? 'text-danger' : undefined}>
                {deadlineLabel(course.deadline)}
              </span>
            )}
          </>
        ) : undefined
      }
      aside={
        <>
          {course.completed && <StatusBadge status="COMPLETED" />}
          <ProgressCount done={course.lessonsDone} total={course.lessonCount} />
        </>
      }
    />
  );
}
