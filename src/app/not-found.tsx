import { Home, Search } from 'lucide-react';
import Link from 'next/link';

import StatusRecoveryCard from '@/components/StatusRecoveryCard';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <StatusRecoveryCard
        badge={
          <span className="text-brand-500 mb-2 text-sm font-bold tracking-wider">
            404
          </span>
        }
        title="找不到此頁面"
        description="您造訪的連結可能已變更或不存在，請返回首頁或前往探索導師。"
        actions={
          <>
            {/* Shared primary / outline Buttons (#1010): colours, 44px
                height, 16px radius and the single no-offset focus ring. */}
            <Button asChild className="gap-2">
              <Link
                href="/"
                data-analytics-click="not_found_home"
                data-analytics-location="not_found"
                data-analytics-feature="navigation"
              >
                <Home className="size-4" aria-hidden="true" />
                返回首頁
              </Link>
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <Link
                href="/mentor-pool"
                data-analytics-click="not_found_mentor_pool"
                data-analytics-location="not_found"
                data-analytics-feature="navigation"
              >
                <Search className="size-4" aria-hidden="true" />
                探索導師
              </Link>
            </Button>
          </>
        }
      />
    </main>
  );
}
