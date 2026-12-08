import { redirect } from 'next/navigation';
import LoginForm from '@/components/auth/LoginForm';
import { getPublicAuthConfig } from '@/lib/auth/config';
import { getAuthenticatedUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const user = await getAuthenticatedUser();
  if (user) {
    redirect('/');
  }

  return <LoginForm initialConfig={getPublicAuthConfig()} />;
}
