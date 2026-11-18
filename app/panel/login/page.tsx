import { usingDefaultPassword } from '@/lib/admin/auth';
import { LoginForm } from './LoginForm';

export const dynamic = 'force-dynamic';

export default function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  const devDefault = usingDefaultPassword() && process.env.NODE_ENV !== 'production';
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <p className="font-display text-6xl uppercase leading-none">Narel</p>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.22em] text-mute">Panel del local</p>
        <LoginForm next={searchParams.next ?? ''} />
        {devDefault && (
          <p className="mt-6 border border-amber-300 bg-amber-50 p-3 font-grotesk text-[13px] text-amber-900">
            Modo desarrollo: la contraseña es <strong>narel</strong>. Para cambiarla, poné <code>ADMIN_PASSWORD=...</code> en <code>.env.local</code>.
          </p>
        )}
      </div>
    </div>
  );
}
