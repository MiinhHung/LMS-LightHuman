import React from 'react';

/** Title block and reading column shared by lessons, practice and quizzes. */
export function LearnArticle({
  title,
  facts,
  children,
}: {
  title: string;
  /** one short line under the title, e.g. "Khoảng 20 phút" */
  facts: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <article className="mx-auto w-full max-w-[760px] flex-1 px-4 pb-14 pt-7 sm:px-6 sm:pt-10">
      <header className="mb-8">
        <h1
          id="learn-title"
          tabIndex={-1}
          className="type-display text-balance text-[26px] leading-[1.2] outline-none sm:text-[32px]"
        >
          {title}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] text-muted">
          {facts}
        </div>
      </header>
      {children}
    </article>
  );
}

export function LearnError({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="mb-6 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-[15px] text-danger"
    >
      {children}
    </p>
  );
}
