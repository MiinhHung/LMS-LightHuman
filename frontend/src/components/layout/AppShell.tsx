'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowSquareOut,
  Bell,
  BookOpen,
  CalendarBlank,
  CaretDown,
  ChartBar,
  CheckSquareOffset,
  ClipboardText,
  Compass,
  FileXls,
  FolderOpen,
  Gear,
  House,
  List,
  SignIn,
  SignOut,
  UserCircle,
  Users,
  X,
} from '@phosphor-icons/react';
import { ROLE_LABELS, type RoleCode } from '@/lib/shared';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { BrandMark } from '@/components/brand/Brand';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

interface NavGroup {
  title?: string;
  items: NavItem[];
}

const ROLE_PRIORITY: RoleCode[] = ['ADMIN', 'HR_ADMIN', 'MENTOR', 'LEARNER'];
function primaryRole(roles: RoleCode[]): RoleCode {
  return ROLE_PRIORITY.find((r) => roles.includes(r)) ?? 'LEARNER';
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function Avatar({
  name,
  url,
  size = 30,
}: {
  name: string;
  url?: string | null;
  size?: number;
}) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gold font-semibold text-ink"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function AppShell({
  children,
  requireAdmin = false,
  requireMentor = false,
  allowPublic = false,
  bleed = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
  requireMentor?: boolean;
  /** Allows unauthenticated visitors (used on the public onboarding portal `/`). */
  allowPublic?: boolean;
  /** No page padding or max width: for screens that lay out their own columns (course player). */
  bleed?: boolean;
}) {
  const {
    user,
    loading,
    unreachable,
    isAdminOrHr,
    isMentor,
    logout,
    refreshUser,
  } = useAuth();
  const [retrying, setRetrying] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isAdminSpace =
    requireAdmin || requireMentor || pathname.startsWith('/admin');

  useEffect(() => {
    if (allowPublic) return;
    if (!loading && !user && !unreachable) {
      router.replace('/login');
    } else if (!loading && user) {
      if (requireAdmin && !isAdminOrHr) router.replace('/dashboard');
      else if (requireMentor && !isMentor) router.replace('/dashboard');
    }
  }, [
    allowPublic,
    loading,
    unreachable,
    user,
    isAdminOrHr,
    isMentor,
    requireAdmin,
    requireMentor,
    router,
  ]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ unreadCount: number }>('/notifications?unreadOnly=true')
      .then((res) => setUnreadCount(res.unreadCount || 0))
      .catch(() => {});
  }, [user, pathname]);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) =>
      e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  if (!allowPublic && !loading && !user && unreachable) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper px-5">
        <div role="alert" className="max-w-md text-center">
          <h1 className="type-display text-[24px]">
            Chưa kết nối được máy chủ
          </h1>
          <p className="mt-3 text-balance text-[15px] text-muted">
            Bạn vẫn đang đăng nhập. Kiểm tra mạng rồi thử lại sau ít phút.
          </p>
          <button
            type="button"
            disabled={retrying}
            onClick={async () => {
              setRetrying(true);
              await refreshUser();
              setRetrying(false);
            }}
            className="btn-primary mt-6 h-11 px-6 text-[15px]"
          >
            {retrying ? 'Đang thử lại' : 'Thử lại'}
          </button>
        </div>
      </main>
    );
  }

  if (!allowPublic && (loading || !user)) {
    return <div className="min-h-screen bg-paper" />;
  }

  const iconProps = { size: 20, weight: 'regular' as const };

  const userNavItems: NavItem[] = [
    { href: '/dashboard', label: 'Tổng quan', icon: <House {...iconProps} /> },
    {
      href: '/onboarding',
      label: 'Hội nhập',
      icon: <Compass {...iconProps} />,
    },
    {
      href: '/courses',
      label: 'Khóa học',
      icon: <BookOpen {...iconProps} />,
    },
    {
      href: '/training-sessions',
      label: 'Lớp Training',
      icon: <CalendarBlank {...iconProps} />,
    },
    {
      href: '/quizzes',
      label: 'Kiểm tra',
      icon: <CheckSquareOffset {...iconProps} />,
    },
    {
      href: '/assignments',
      label: 'Thực hành',
      icon: <ClipboardText {...iconProps} />,
    },
  ];

  const adminNavGroups: NavGroup[] = [
    {
      items: [
        {
          href: '/admin',
          label: 'Tổng quan',
          icon: <ChartBar {...iconProps} />,
        },
      ],
    },
    {
      title: 'Đào tạo',
      items: [
        ...(isAdminOrHr
          ? [
              {
                href: '/admin/courses',
                label: 'Khóa học',
                icon: <FolderOpen {...iconProps} />,
              },
            ]
          : []),
        {
          href: '/admin/training-sessions',
          label: 'Lớp Training',
          icon: <CalendarBlank {...iconProps} />,
        },
        {
          href: '/admin/grading',
          label: 'Chấm bài',
          icon: <CheckSquareOffset {...iconProps} />,
        },
      ],
    },
    ...(isAdminOrHr
      ? [
          {
            title: 'Quản lý',
            items: [
              {
                href: '/admin/users',
                label: 'Nhân viên',
                icon: <Users {...iconProps} />,
              },
              {
                href: '/admin/reports',
                label: 'Báo cáo',
                icon: <FileXls {...iconProps} />,
              },
              {
                href: '/admin/settings',
                label: 'Cài đặt',
                icon: <Gear {...iconProps} />,
              },
            ],
          },
        ]
      : []),
  ];

  const isActive = (href: string) =>
    href === '/admin'
      ? pathname === '/admin'
      : pathname === href || pathname.startsWith(`${href}/`);

  /** Admin menu: a column on large screens, the opened menu on smaller ones. */
  const adminNav = (
    <nav aria-label="Điều hướng quản trị" className="space-y-6">
      {adminNavGroups.map((group) => (
        <div key={group.title ?? 'home'}>
          {group.title && (
            <p className="mb-1 px-3 text-[14px] text-muted">{group.title}</p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors lg:min-h-10 ${
                      active
                        ? 'bg-gold-soft font-semibold text-ink'
                        : 'font-medium text-body hover:bg-subtle hover:text-ink'
                    }`}
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const bell = user ? (
    <Link
      href="/notifications"
      className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-subtle"
      aria-label={
        unreadCount > 0 ? `${unreadCount} thông báo chưa đọc` : 'Thông báo'
      }
    >
      <Bell size={18} />
      {unreadCount > 0 && (
        <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-semibold text-white">
          {unreadCount}
        </span>
      )}
    </Link>
  ) : null;

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isAdminSpace
            ? 'border-ink/15 bg-wash/95 text-ink'
            : 'border-line bg-white/95 text-ink'
        }`}
      >
        <div
          className={`flex h-16 items-center justify-between gap-4 px-4 sm:px-6 ${
            isAdminSpace ? '' : 'mx-auto max-w-[1320px] lg:px-8'
          }`}
        >
          {/* Left: Logo only */}
          <Link
            href={isAdminSpace ? '/admin' : user ? '/dashboard' : '/'}
            aria-label="Light Human LMS"
            className="flex shrink-0 items-center"
          >
            <BrandMark tone="dark" size="sm" />
          </Link>

          {/* Right: Text nav links + Space link + Auth/Account */}
          <div className="flex items-center gap-3 lg:gap-5">
            {!isAdminSpace && (
              <nav
                aria-label="Điều hướng học tập"
                className="hidden items-center gap-6 lg:flex"
              >
                {userNavItems.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`relative inline-flex h-16 items-center text-[14px] whitespace-nowrap transition-colors ${
                        active
                          ? 'font-semibold text-ink'
                          : 'font-medium text-muted hover:text-ink'
                      }`}
                    >
                      {item.label}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute right-0 bottom-0 left-0 h-[3px] rounded-t-full bg-gold"
                        />
                      )}
                    </Link>
                  );
                })}
              </nav>
            )}

            {user && isMentor && (
              <Link
                href={isAdminSpace ? '/dashboard' : '/admin'}
                className="hidden h-10 items-center gap-1.5 text-[14px] font-medium text-navy underline-offset-4 hover:underline sm:inline-flex whitespace-nowrap"
              >
                {isAdminSpace ? 'Trang Học viên' : 'Trang Quản trị'}
              </Link>
            )}

            {bell}

            {!user && loading ? (
              // Not known yet who is here: do not offer a login to someone signed in
              <span
                aria-hidden="true"
                className="h-9 w-28 animate-pulse rounded-full bg-subtle motion-reduce:animate-none"
              />
            ) : !user ? (
              <Link
                href="/login"
                className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-[14px] whitespace-nowrap"
              >
                <SignIn size={16} />
                Đăng nhập
              </Link>
            ) : (
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-subtle"
                >
                  <Avatar name={user.fullName} url={user.avatarUrl} />
                  <span className="hidden max-w-[140px] truncate text-left sm:block">
                    <span className="block truncate text-[14px] font-semibold text-ink">
                      {user.fullName}
                    </span>
                    <span className="block text-[14px] text-muted">
                      {ROLE_LABELS[primaryRole(user.roles)]}
                    </span>
                  </span>
                  <CaretDown size={13} className="hidden text-muted sm:block" />
                </button>
                {menuOpen && (
                  <div
                    role="menu"
                    className="animate-editorial-enter absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-white py-1 text-ink shadow-[0_18px_40px_-20px_rgba(13,26,61,0.45)]"
                  >
                    <div className="border-b border-line px-4 py-3">
                      <p className="truncate text-[14px] font-semibold text-ink">
                        {user.fullName}
                      </p>
                      <p className="truncate text-[14px] text-muted">
                        {user.email}
                      </p>
                    </div>
                    {isMentor && (
                      <Link
                        role="menuitem"
                        href={isAdminSpace ? '/dashboard' : '/admin'}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-[14px] font-medium text-navy hover:bg-wash sm:hidden"
                      >
                        <ArrowSquareOut size={17} />
                        {isAdminSpace ? 'Về trang Học viên' : 'Trang Quản trị'}
                      </Link>
                    )}
                    <Link
                      role="menuitem"
                      href="/profile"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-[14px] text-ink hover:bg-wash"
                    >
                      <UserCircle size={17} className="text-muted" />
                      Cài đặt tài khoản
                    </Link>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={logout}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[14px] text-danger hover:bg-danger-soft"
                    >
                      <SignOut size={17} />
                      Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="rounded-lg p-2 text-ink hover:bg-subtle lg:hidden"
              aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
            >
              {mobileOpen ? <X size={20} /> : <List size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-white px-4 py-3 text-ink lg:hidden">
            {isAdminSpace ? (
              adminNav
            ) : (
              <nav className="grid gap-1 sm:grid-cols-2">
                {userNavItems.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-[15px] ${
                        active
                          ? 'bg-gold-soft font-semibold text-ink'
                          : 'font-medium text-muted hover:bg-wash hover:text-ink'
                      }`}
                    >
                      {item.icon}
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>
        )}
      </header>

      <div className="flex flex-1">
        {isAdminSpace && (
          <aside className="sticky top-16 hidden h-[calc(100dvh-4rem-1px)] w-60 shrink-0 overflow-y-auto border-r border-line bg-wash px-3 py-6 lg:block">
            {adminNav}
          </aside>
        )}
        <main
          key={pathname}
          className={`page-enter min-w-0 flex-1 ${
            bleed
              ? ''
              : 'mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8'
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
