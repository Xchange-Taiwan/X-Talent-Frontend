'use client';

import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

import StatusRecoveryCard from '@/components/StatusRecoveryCard';
import { Button } from '@/components/ui/button';
import { tryRecoverFromChunkLoadError } from '@/lib/chunkErrorRecovery';
import { buildBaseEvent, captureError } from '@/lib/monitoring';

interface Props {
  children: React.ReactNode;
  /** Optional fallback UI rendered when a render error is caught (pass explicit null for silent boundaries) */
  fallback?: React.ReactNode;
  /** Component or page name for easier log filtering */
  componentName?: string;
}

interface State {
  hasError: boolean;
}

export function DefaultErrorFallback({ onRetry }: { onRetry?: () => void }) {
  const handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  return (
    <div className="my-12 w-full px-4">
      <StatusRecoveryCard
        role="alert"
        badge={
          <div className="bg-brand-500/10 mb-4 flex size-14 items-center justify-center rounded-full">
            <AlertTriangle
              className="text-brand-500 size-7"
              aria-hidden="true"
            />
          </div>
        }
        title="畫面載入發生異常"
        description="系統處理此頁面時遇到未預期的問題，請重新整理頁面或返回首頁繼續操作。"
        // Shared Buttons (#1010): the first action is the primary, the others
        // outline; 44px, 16px radius, single no-offset focus ring. Only layout
        // (icon gap) is set here.
        actions={
          <>
            {onRetry && (
              <Button
                type="button"
                onClick={onRetry}
                className="gap-2"
                data-analytics-click="error_boundary_retry"
                data-analytics-location="error_boundary"
                data-analytics-feature="navigation"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                重試區塊
              </Button>
            )}
            <Button
              type="button"
              variant={onRetry ? 'outline' : 'default'}
              onClick={handleReload}
              className="gap-2"
              data-analytics-click="error_boundary_reload"
              data-analytics-location="error_boundary"
              data-analytics-feature="navigation"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              重新整理頁面
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <Link
                href="/"
                data-analytics-click="error_boundary_home"
                data-analytics-location="error_boundary"
                data-analytics-feature="navigation"
              >
                <Home className="size-4" aria-hidden="true" />
                返回首頁
              </Link>
            </Button>
          </>
        }
      />
    </div>
  );
}

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    if (tryRecoverFromChunkLoadError(error)) {
      return;
    }
    captureError({
      ...buildBaseEvent('runtime_error.react_render', error),
      componentStack: info.componentStack ?? undefined,
      componentName: this.props.componentName,
    });
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined) {
        return this.props.fallback;
      }
      return <DefaultErrorFallback onRetry={this.handleReset} />;
    }
    return this.props.children;
  }
}
