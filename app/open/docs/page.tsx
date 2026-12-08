import { headers } from 'next/headers';
import OpenDocsConsole from '@/components/open/OpenDocsConsole';
import { getOpenCacheStats } from '@/lib/open/cache';
import { isOpenApiAuthRequired } from '@/lib/open/http';

export const dynamic = 'force-dynamic';

export default async function OpenDocsPage() {
  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host')?.split(',')[0]?.trim() || hdrs.get('host') || 'localhost:3000';
  const proto =
    hdrs.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
    (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');

  const origin = `${proto}://${host}`;
  const stats = getOpenCacheStats();

  return (
    <OpenDocsConsole
      initialOrigin={origin}
      cacheCount={stats.count}
      totalHits={stats.totalHits}
      authRequired={isOpenApiAuthRequired()}
    />
  );
}
