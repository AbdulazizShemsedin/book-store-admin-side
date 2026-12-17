import { resolveAssetUrl } from '@/lib/utils/asset-resolver';
import type { AdminAccount } from '@/types/domain';

export function AdminAvatar({ account, large = false }: { account: AdminAccount; large?: boolean }) {
  const url = resolveAssetUrl(account.avatar);
  const size = large ? 'h-20 w-20 rounded-2xl text-2xl' : 'h-8 w-8 rounded-lg text-xs';
  return (
    <span className={`relative grid shrink-0 place-items-center overflow-hidden bg-emerald-900 font-bold text-white ${size}`}>
      {(account.name || account.email).charAt(0).toUpperCase()}
      {url && (
        // Avatar URLs can point to storage hosts outside the Next image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={url} src={url} alt="" className="absolute inset-0 h-full w-full object-cover"
          onError={event => { event.currentTarget.hidden = true; }} />
      )}
    </span>
  );
}
