import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import Button from './Button';
import IconCircle from './IconCircle';
import { EmptyShopSvg } from './ShopIllustrations';

export function LoadingState({ label = 'Loading your shop...' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-yellow text-brand-black">
        <Loader2 className="h-6 w-6 animate-spin" strokeWidth={2.2} />
      </div>
      <p className="mt-4 text-sm font-bold text-ink">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  useIllustration = false,
  icon,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center">
      {useIllustration ? (
        <EmptyShopSvg className="mb-4 h-28 w-36" />
      ) : icon ? (
        <IconCircle icon={icon} size="lg" className="mb-4" />
      ) : null}
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>
      )}
      {actionLabel && onAction && (
        <Button variant="primary" size="md" className="mt-5" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'Please try again.',
  onRetry,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center">
      <IconCircle icon={AlertCircle} size="lg" className="mb-4" />
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="md" className="mt-5" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" strokeWidth={2} />
          Try again
        </Button>
      )}
    </div>
  );
}
