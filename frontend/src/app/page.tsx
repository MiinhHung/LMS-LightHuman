'use client';

import React from 'react';
import { AccountNotice } from '@/components/home/AccountNotice';
import { CompanyFeed } from '@/components/home/CompanyFeed';
import { HomeCarousel } from '@/components/home/HomeCarousel';
import { OnboardingSteps } from '@/components/home/OnboardingSteps';
import { TrainingMenu } from '@/components/home/TrainingMenu';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/lib/auth-context';
import { COMPANY } from '@/lib/brand-content';

/** Public home page. Copy lives in lib/home-content.ts and lib/brand-content.ts. */
export default function HomePage() {
  const { user, loading } = useAuth();
  const signedIn = Boolean(user);

  return (
    <AppShell allowPublic>
      <h1 className="sr-only">Cổng đào tạo Light Human</h1>
      <div className="space-y-12 lg:space-y-16">
        <div className="grid grid-cols-1 gap-5 lg:min-h-[516px] lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          {/* On phones the slides come first, then the menu */}
          <div className="order-2 lg:order-1">
            <TrainingMenu signedIn={signedIn} pending={loading} />
          </div>
          <div className="order-1 grid lg:order-2">
            <HomeCarousel signedIn={signedIn} pending={loading} />
          </div>
        </div>
        <OnboardingSteps signedIn={signedIn} />
        <CompanyFeed />
        {!signedIn && !loading && <AccountNotice />}
        <footer className="border-t border-line pt-6 text-[14px] text-muted">
          <address className="flex flex-wrap gap-x-6 gap-y-1 not-italic">
            <span>{COMPANY.legalName}</span>
            <span>{COMPANY.address}</span>
            <a href={`mailto:${COMPANY.email}`} className="hover:underline">
              {COMPANY.email}
            </a>
          </address>
        </footer>
      </div>
    </AppShell>
  );
}
