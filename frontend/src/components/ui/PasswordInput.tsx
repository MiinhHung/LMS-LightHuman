'use client';

import React, { useState } from 'react';
import { Eye, EyeSlash } from '@phosphor-icons/react';

/**
 * Password field with a show/hide toggle (ported from MKT-LightHuman's common/PasswordInput).
 * Each field keeps its own visibility state. Input styling comes in through `className`;
 * the caller must leave right padding (pr-11) for the eye button.
 */
export function PasswordInput({
  className = '',
  ...inputProps
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);
  const label = visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';

  return (
    <div className="relative">
      <input
        {...inputProps}
        type={visible ? 'text' : 'password'}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        disabled={inputProps.disabled}
        title={label}
        aria-label={label}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted transition-colors hover:text-ink"
      >
        {visible ? <EyeSlash size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
