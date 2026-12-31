'use client';

import React from 'react';
import { CheckCircle, Circle } from '@phosphor-icons/react';
import { passwordRules } from '@/lib/password';

/**
 * Live checklist of the password policy, updated on every keystroke
 * (ported from MKT-LightHuman's common/PasswordChecklist).
 */
export function PasswordChecklist({
  password,
  hideWhenEmpty = true,
  id,
}: {
  password: string;
  /** lets the password field point here with aria-describedby */
  id?: string;
  /** hide entirely while the field is empty so a fresh form stays quiet */
  hideWhenEmpty?: boolean;
}) {
  if (hideWhenEmpty && password.length === 0) return null;

  const rules = passwordRules(password);
  const passed = rules.filter((r) => r.passed).length;
  const valid = passed === rules.length;

  return (
    <div id={id} className="mt-2 space-y-2">
      <div className="flex items-center gap-2">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-subtle">
          <div
            className={`h-full rounded-full transition-all duration-300 ${valid ? 'bg-success' : passed > 0 ? 'bg-amber' : 'bg-danger'}`}
            style={{ width: `${Math.max(8, (passed / rules.length) * 100)}%` }}
          />
        </div>
        <span
          className={`text-[12px] font-medium ${valid ? 'text-success' : 'text-warn'}`}
        >
          {valid ? 'Đạt yêu cầu' : 'Chưa đạt yêu cầu'}
        </span>
      </div>

      <ul className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={`flex items-center gap-1.5 text-[12px] ${rule.passed ? 'text-success' : 'text-muted'}`}
          >
            {rule.passed ? (
              <CheckCircle size={14} weight="fill" className="shrink-0" />
            ) : (
              <Circle size={14} className="shrink-0" />
            )}
            <span>{rule.label}</span>
            <span className="sr-only">
              {rule.passed ? 'đã đạt' : 'chưa đạt'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
