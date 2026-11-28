'use client';

import { Calendar, Check } from 'lucide-react';

import {
  MenteeWelcomeFlipCard,
  MentorWelcomeFlipCard,
} from '@/components/profile/welcome-card';
import { Button } from '@/components/ui/button';
import { UserType } from '@/hooks/user/user-data/useUserData';

interface Props {
  userData: UserType;
  isMentor?: boolean;
  onGoToMentorPool: () => void;
  onBackToProfile: () => void;
  onSetupSchedule?: () => void;
  onEditProfile?: () => void;
}

export default function ProfileCardUI({
  userData,
  isMentor,
  onGoToMentorPool,
  onBackToProfile,
  onSetupSchedule,
  onEditProfile,
}: Props) {
  const resolvedIsMentor = isMentor ?? userData.is_mentor;

  if (resolvedIsMentor) {
    return (
      <div className="mx-auto w-11/12 max-w-[800px] pt-10 pb-20">
        <div className="flex items-center justify-center gap-3 text-center">
          <span
            aria-hidden="true"
            className="bg-brand-50 text-brand-700 inline-flex size-8 shrink-0 items-center justify-center rounded-full"
          >
            <Check className="size-4 stroke-[2.5]" />
          </span>
          <h1 className="text-text-primary text-2xl font-bold">
            Mentor 資料已建立完成
          </h1>
        </div>

        <div className="py-8">
          <MentorWelcomeFlipCard
            userData={userData}
            onEditProfile={onEditProfile}
          />
        </div>

        <div className="border-background-border mx-auto mb-6 max-w-[560px] border-t" />

        <section
          aria-label="開放可預約時段"
          className="border-background-border bg-brand-50/55 mx-auto flex max-w-[560px] flex-col items-center justify-between gap-4 rounded-xl border p-4 sm:flex-row"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="border-background-border bg-background-white text-text-secondary grid size-9 shrink-0 place-items-center rounded-full border"
            >
              <Calendar className="size-4" />
            </span>
            <h3 className="text-text-primary text-base font-bold">
              開放可預約時段
            </h3>
          </div>
          <Button
            variant="default"
            className="bg-brand-500 text-text-primary hover:bg-brand-600 focus-visible:ring-brand-700 h-10 rounded-md px-4 font-semibold focus-visible:ring-offset-0"
            onClick={onSetupSchedule ?? onBackToProfile}
          >
            設定時段
          </Button>
        </section>

        <div className="mx-auto mt-4 flex max-w-[560px] justify-end">
          <Button
            variant="ghost"
            className="text-text-secondary hover:text-text-primary rounded-md px-4 py-2 text-sm font-medium focus-visible:ring-offset-0"
            onClick={onBackToProfile}
          >
            前往導師頁
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-11/12 max-w-[800px] pt-10 pb-20">
      <div className="flex items-center justify-center gap-3 text-center">
        <span
          aria-hidden="true"
          className="bg-brand-50 text-brand-700 inline-flex size-8 shrink-0 items-center justify-center rounded-full"
        >
          <Check className="size-4 stroke-[2.5]" />
        </span>
        <h1 className="text-text-primary text-2xl font-bold">
          學員資料建立完成
        </h1>
      </div>
      <p className="text-text-secondary mt-3 text-center text-sm">
        接下來，找一位導師聊聊吧。
      </p>

      <div className="py-8">
        <MenteeWelcomeFlipCard userData={userData} />
      </div>

      <div className="mx-auto flex max-w-[560px] flex-wrap justify-center gap-3">
        <Button variant="default" onClick={onGoToMentorPool}>
          開始尋找導師
        </Button>
        <Button variant="outline" onClick={onBackToProfile}>
          前往個人頁
        </Button>
      </div>
    </div>
  );
}
