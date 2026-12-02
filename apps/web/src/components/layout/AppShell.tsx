'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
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
  SignOut,
  UserCircle,
  Users,
  X,
} from '@phosphor-icons/react';
import { ROLE_LABELS, type RoleCode } from '@lms/shared';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Book } from '@/components/brand/Book';
import { BrandMark } from '@/components/brand/Brand';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

/** The highest role decides the label shown under the user's name. */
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
  size = 32,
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
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
  requireMentor?: boolean;
}) {
  const { user, loading, isAdminOrHr, isMentor, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user) {
      if (requireAdmin && !isAdminOrHr) router.replace('/dashboard');
      else if (requireMentor && !isMentor) router.replace('/dashboard');
    }
  }, [
    loading,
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

  // close the account menu on outside click / Escape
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

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <div className="space-y-4 text-center">
          <div className="flex justify-center">
            <Book variant="loop" size="sm" />
          </div>
          <p className="text-sm text-muted">Đang mở không gian học tập…</p>
        </div>
      </div>
    );
  }

  const icon = { size: 18, weight: 'regular' as const };

  const groups: NavGroup[] = [
    {
      label: 'Học tập',
      items: [
        { href: '/dashboard', label: 'Tổng quan', icon: <House {...icon} /> },
        {
          href: '/onboarding',
          label: 'Hội nhập văn hóa',
          icon: <Compass {...icon} />,
        },
        {
          href: '/courses',
          label: 'Đào tạo chuyên môn',
          icon: <BookOpen {...icon} />,
        },
        {
          href: '/training-sessions',
          label: 'Lớp Training',
          icon: <CalendarBlank {...icon} />,
        },
        {
          href: '/quizzes',
          label: 'Bài kiểm tra',
          icon: <CheckSquareOffset {...icon} />,
        },
        {
          href: '/assignments',
          label: 'Thực hành & KPI',
          icon: <ClipboardText {...icon} />,
        },
      ],
    },
  ];

  if (isMentor) {
    groups.push({
      label: 'Quản trị',
      items: [
        {
          href: '/admin',
          label: 'Dashboard đào tạo',
          icon: <ChartBar {...icon} />,
        },
        ...(isAdminOrHr
          ? [
              {
                href: '/admin/courses',
                label: 'Khóa học & giáo án',
                icon: <FolderOpen {...icon} />,
              },
              {
                href: '/admin/users',
                label: 'Nhân viên',
                icon: <Users {...icon} />,
              },
            ]
          : []),
        {
          href: '/admin/training-sessions',
          label: 'Lớp & điểm danh',
          icon: <CalendarBlank {...icon} />,
        },
        {
          href: '/admin/grading',
          label: 'Chấm bài',
          icon: <CheckSquareOffset {...icon} />,
        },
        ...(isAdminOrHr
          ? [
              {
                href: '/admin/reports',
                label: 'Báo cáo',
                icon: <FileXls {...icon} />,
              },
              {
                href: '/admin/settings',
                label: 'Cài đặt',
                icon: <Gear {...icon} />,
              },
            ]
          : []),
      ],
    });
  }

  const isActive = (href: string) =>
    href === '/admin'
      ? pathname === '/admin'
      : pathname === href || pathname.startsWith(`${href}/`);

  // where am I: shown in the top bar
  const current = groups
    .flatMap((g) => g.items.map((i) => ({ group: g.label, ...i })))
    .find((i) => isActive(i.href));

  const sidebarBody = (
    <div className="flex h-full flex-col px-3 pb-4 pt-5">
      <div className="flex items-center justify-between px-2 pb-7">
        <Link href="/dashboard" aria-label="Light Human — về trang tổng quan">
          <BrandMark tone="light" size="sm" />
        </Link>
        <button
          type="button"
          className="rounded-md p-1 text-white/70 hover:text-white lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Đóng menu"
        >
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 space-y-7 overflow-y-auto">
        {groups.map((g) => (
          <nav key={g.label} aria-label={g.label}>
            <p className="px-3 pb-2 font-mono text-[11px] text-white/35">
              {g.label}
            </p>
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] transition-colors ${
                        active
                          ? 'bg-white/[0.09] font-medium text-white'
                          : 'text-white/60 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute -left-3 top-2 bottom-2 w-[3px] rounded-r-full bg-gold transition-opacity ${
                          active ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                      <span
                        className={
                          active
                            ? 'text-gold'
                            : 'text-white/45 group-hover:text-white/80'
                        }
                      >
                        {item.icon}
                      </span>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ))}
      </div>

      <p className="px-3 pt-4 font-mono text-[11px] text-white/30">
        Light Human Academy
      </p>
    </div>
  );

  const bell = (
    <Link
      href="/notifications"
      className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink"
      aria-label={
        unreadCount > 0 ? `${unreadCount} thông báo chưa đọc` : 'Thông báo'
      }
    >
      <Bell size={19} />
      {unreadCount > 0 && (
        <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
          {unreadCount}
        </span>
      )}
    </Link>
  );

  return (
    <div className="flex min-h-screen bg-paper">
      <aside className="hidden w-[248px] shrink-0 bg-navy-deep lg:block">
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] bg-navy-deep shadow-xl">
            {sidebarBody}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-paper/85 px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="-ml-1 rounded-md p-1.5 text-ink lg:hidden"
            aria-label="Mở menu"
          >
            <List size={22} />
          </button>
          <div className="min-w-0 flex-1 truncate text-[13px]">
            {current ? (
              <>
                <span className="text-muted">{current.group}</span>
                <span className="mx-2 text-line-strong">/</span>
                <span className="font-medium text-ink">{current.label}</span>
              </>
            ) : (
              <span className="font-medium text-ink">Light Human Academy</span>
            )}
          </div>

          {bell}

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-subtle"
            >
              <Avatar name={user.fullName} url={user.avatarUrl} />
              <span className="hidden max-w-[160px] truncate text-left sm:block">
                <span className="block truncate text-[13px] font-medium text-ink">
                  {user.fullName}
                </span>
                <span className="block text-[11px] text-muted">
                  {ROLE_LABELS[primaryRole(user.roles)]}
                </span>
              </span>
              <CaretDown size={13} className="hidden text-muted sm:block" />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="animate-editorial-enter absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-[0_18px_40px_-20px_rgba(13,26,61,0.45)]"
              >
                <div className="border-b border-line px-4 py-3">
                  <p className="truncate text-[13px] font-semibold text-ink">
                    {user.fullName}
                  </p>
                  <p className="truncate text-[12px] text-muted">
                    {user.email}
                  </p>
                </div>
                <Link
                  role="menuitem"
                  href="/profile"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-ink hover:bg-wash"
                >
                  <UserCircle size={17} className="text-muted" />
                  Hồ sơ cá nhân
                </Link>
                <button
                  role="menuitem"
                  type="button"
                  onClick={logout}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] text-danger hover:bg-danger-soft"
                >
                  <SignOut size={17} />
                  Đăng xuất
                </button>
              </div>
            )}
          </div>
        </header>

        <main
          key={pathname}
          className="page-enter mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
