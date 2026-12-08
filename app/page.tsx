import { redirect } from 'next/navigation';
import GeneratorWorkspace from '@/components/GeneratorWorkspace';
import { getPublicAuthConfig } from '@/lib/auth/config';
import { getAuthenticatedUser, toSafeUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/login');
  }

  return (
    <GeneratorWorkspace
      initialUser={toSafeUser(user)}
      initialAuthConfig={getPublicAuthConfig()}
    />
  );
}
