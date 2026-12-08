import RegisterForm from '@/components/auth/RegisterForm';
import { getPublicAuthConfig } from '@/lib/auth/config';

export const dynamic = 'force-dynamic';

export default function RegisterPage() {
  return <RegisterForm initialConfig={getPublicAuthConfig()} />;
}
