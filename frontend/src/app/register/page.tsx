'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle, Info } from '@phosphor-icons/react';
import { apiFetch } from '@/lib/api';
import { firstPasswordIssue } from '@/lib/password';
import { useFeedback } from '@/lib/use-feedback';
import { Alert } from '@/components/ui/Alert';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { DatePicker } from '@/components/ui/DatePicker';
import { PasswordChecklist } from '@/components/ui/PasswordChecklist';
import {
  AuthShell,
  FieldError,
  authButtonCls,
  authInputCls,
  authLabelCls,
  authLinkCls,
} from '@/components/auth/AuthShell';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Same pattern as CreateAccountRequestDto
const PHONE_RE = /^[0-9+().\s-]{8,20}$/;

type Field =
  'fullName' | 'phone' | 'email' | 'dob' | 'password' | 'confirmPassword';

/** Element id of each field that can be refused. */
const FIELD_ID: Record<Field, string> = {
  fullName: 'reg-name',
  phone: 'reg-phone',
  email: 'reg-email',
  dob: 'reg-dob',
  password: 'reg-password',
  confirmPassword: 'reg-confirm',
};

/**
 * Sign-up request. No account exists until Admin or HR approves it under
 * Nhân viên > Chờ duyệt.
 */
export default function RegisterPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    dob: '',
    gender: 'Nam',
    password: '',
    confirmPassword: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { feedback, showErrorFrom, clear } = useFeedback();
  const [invalid, setInvalid] = useState<{ field: Field; text: string }>();
  // Set after mount: the prerendered page must not carry the build date
  const [today, setToday] = useState('');
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => setToday(new Date().toLocaleDateString('en-CA')), []);

  // The form is gone after submit, so move focus to what replaced it
  useEffect(() => {
    if (!submitted) return;
    window.scrollTo(0, 0);
    summaryRef.current?.focus();
  }, [submitted]);

  const setValue = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setInvalid((prev) => (prev?.field === key ? undefined : prev));
  };

  const set =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setValue(key, e.target.value);

  const reject = (field: Field, text: string) => {
    setInvalid({ field, text });
    // Focusing also scrolls the field into view on this long form
    document.getElementById(FIELD_ID[field])?.focus();
  };

  const errorText = (field: Field) =>
    invalid?.field === field ? invalid.text : undefined;

  const errorProps = (field: Field, describedBy = '') => {
    const ids = [
      describedBy,
      errorText(field) ? `${FIELD_ID[field]}-error` : '',
    ]
      .filter(Boolean)
      .join(' ');
    return {
      'aria-invalid': errorText(field) ? true : undefined,
      'aria-describedby': ids || undefined,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    clear();
    setInvalid(undefined);
    if (!form.fullName.trim())
      return reject('fullName', 'Vui lòng nhập họ và tên.');
    if (form.phone.trim() && !PHONE_RE.test(form.phone.trim()))
      return reject('phone', 'Số điện thoại không hợp lệ.');
    if (!EMAIL_RE.test(form.email.trim()))
      return reject('email', 'Vui lòng nhập email hợp lệ.');
    if (!form.dob)
      return reject(
        'dob',
        'Nhập ngày sinh theo dạng ngày/tháng/năm, ví dụ 25/04/2000.',
      );
    if (today && form.dob > today)
      return reject('dob', 'Ngày sinh không thể ở tương lai.');
    const issue = firstPasswordIssue(form.password);
    if (issue) return reject('password', issue);
    if (form.password !== form.confirmPassword)
      return reject('confirmPassword', 'Mật khẩu xác nhận không khớp.');

    setSubmitting(true);
    try {
      await apiFetch('/account-requests', {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          dateOfBirth: form.dob,
          gender: form.gender === 'Nữ' ? 'FEMALE' : 'MALE',
          password: form.password,
        }),
      });
      setSubmitted(true);
    } catch (err) {
      showErrorFrom(err, 'Chưa gửi được yêu cầu đăng ký. Hãy thử lại.');
      // Only on failure: after success the form is replaced
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      art="register"
      title={submitted ? 'Đăng ký thành công' : 'Đăng ký tài khoản'}
      subtitle={
        submitted
          ? undefined
          : 'Dành cho nhân viên mới và thực tập sinh chưa có tài khoản.'
      }
      footer={
        submitted ? undefined : (
          <p>
            Đã có tài khoản?{' '}
            <Link href="/login" className={authLinkCls}>
              Đăng nhập
            </Link>
          </p>
        )
      }
    >
      {submitted ? (
        <div ref={summaryRef} tabIndex={-1} className="outline-none">
          <div className="flex flex-col items-center text-center">
            <CheckCircle size={44} weight="fill" className="text-success" />
            <p className="mt-3 max-w-[46ch] text-balance text-[15px] leading-relaxed text-body">
              Yêu cầu của bạn đang <strong>chờ Admin duyệt</strong>. Duyệt xong,
              bạn đăng nhập bằng email và mật khẩu vừa đặt.
            </p>
          </div>
          <dl className="mt-4 divide-y divide-line border-y border-line text-[14px]">
            {[
              ['Họ và tên', form.fullName],
              ['Email', form.email],
              ['Số điện thoại', form.phone || 'Chưa nhập'],
              ['Ngày sinh', form.dob.split('-').reverse().join('/')],
              ['Giới tính', form.gender],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[112px_1fr] gap-2 py-3">
                <dt className="text-muted">{k}</dt>
                <dd className="min-w-0 break-words font-medium text-ink">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          {/* The API answers the same for a known email, so say what to do in that case */}
          <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
            Nếu email này đã có tài khoản, hãy đăng nhập hoặc liên hệ HR để đặt
            lại mật khẩu.
          </p>
          <Link href="/login" className={`${authButtonCls} mt-4`}>
            Về trang đăng nhập
          </Link>
        </div>
      ) : (
        <>
          {/* No border, so the note does not read as one more field */}
          <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-info-soft/70 px-3.5 py-2 text-[12.5px] leading-snug text-ink">
            <Info size={16} className="mt-0.5 shrink-0 text-navy" />
            <p>Tài khoản cần Admin duyệt. Duyệt xong bạn mới đăng nhập được.</p>
          </div>

          <Alert feedback={feedback} onDismiss={clear} className="mb-4" />

          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 gap-x-4 gap-y-3 md:grid-cols-2"
            noValidate
          >
            <div>
              <label htmlFor="reg-name" className={authLabelCls}>
                Họ và tên
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                required
                value={form.fullName}
                onChange={set('fullName')}
                placeholder="VD: Nguyễn Thảo Vy"
                className={authInputCls}
                {...errorProps('fullName')}
              />
              <FieldError id="reg-name-error" text={errorText('fullName')} />
            </div>

            <div>
              <label htmlFor="reg-phone" className={authLabelCls}>
                Số điện thoại{' '}
                <span className="font-normal text-muted">(không bắt buộc)</span>
              </label>
              <input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={set('phone')}
                placeholder="0912 345 678"
                className={authInputCls}
                {...errorProps('phone')}
              />
              <FieldError id="reg-phone-error" text={errorText('phone')} />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="reg-email" className={authLabelCls}>
                Email công việc
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={set('email')}
                placeholder="VD: vy.nguyen@lighthuman.vn"
                className={authInputCls}
                {...errorProps('email')}
              />
              <FieldError id="reg-email-error" text={errorText('email')} />
            </div>

            <div>
              <label htmlFor="reg-dob" className={authLabelCls}>
                Ngày sinh
              </label>
              <DatePicker
                id="reg-dob"
                autoComplete="bday"
                max={today || undefined}
                required
                value={form.dob}
                onChange={(dob) => setValue('dob', dob)}
                className={authInputCls}
                {...errorProps('dob')}
              />
              <FieldError id="reg-dob-error" text={errorText('dob')} />
            </div>

            <fieldset>
              <legend className={authLabelCls}>Giới tính</legend>
              {/* Soft recessed track with sliding thumb, matched to the date field height */}
              <div className="relative grid h-11 w-full grid-cols-2 rounded-xl bg-subtle/75 p-1 md:h-(--auth-control)">
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-[0_1px_2px_rgba(13,26,61,0.06),0_2px_6px_-1px_rgba(13,26,61,0.08)] ring-1 ring-ink/[0.05] transition-transform duration-200 ease-(--ease-out-quint) motion-reduce:transition-none ${
                    form.gender === 'Nữ' ? 'translate-x-full' : 'translate-x-0'
                  }`}
                />
                {(['Nam', 'Nữ'] as const).map((option) => {
                  const selected = form.gender === option;
                  return (
                    <label
                      key={option}
                      className={`relative z-10 flex cursor-pointer items-center justify-center rounded-lg text-[14px] font-medium transition-colors duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber-deep ${
                        selected ? 'text-ink' : 'text-muted hover:text-ink'
                      }`}
                    >
                      <input
                        type="radio"
                        name="gender"
                        value={option}
                        checked={selected}
                        onChange={set('gender')}
                        className="sr-only"
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label htmlFor="reg-password" className={authLabelCls}>
                Mật khẩu
              </label>
              <PasswordInput
                id="reg-password"
                autoComplete="new-password"
                required
                value={form.password}
                onChange={set('password')}
                placeholder="Nhập mật khẩu"
                className={authInputCls}
                {...errorProps(
                  'password',
                  'reg-password-note reg-password-rules',
                )}
              />
              <FieldError
                id="reg-password-error"
                text={errorText('password')}
              />
            </div>

            <div>
              <label htmlFor="reg-confirm" className={authLabelCls}>
                Xác nhận mật khẩu
              </label>
              <PasswordInput
                id="reg-confirm"
                autoComplete="new-password"
                required
                value={form.confirmPassword}
                onChange={set('confirmPassword')}
                placeholder="Nhập lại mật khẩu"
                className={authInputCls}
                {...errorProps('confirmPassword')}
              />
              <FieldError
                id="reg-confirm-error"
                text={errorText('confirmPassword')}
              />
            </div>

            <div className="md:col-span-2">
              <PasswordChecklist
                id="reg-password-rules"
                password={form.password}
              />
              <p id="reg-password-note" className="text-[12.5px] text-muted">
                8 đến 12 ký tự, có số và ký tự đặc biệt.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`${authButtonCls} mt-1 md:col-span-2`}
            >
              {submitting ? 'Đang gửi…' : 'Đăng ký'}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
