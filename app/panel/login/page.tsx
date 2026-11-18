/* eslint-disable @next/next/no-img-element */
import { usingDefaultPassword } from '@/lib/admin/auth';
import { LoginForm } from './LoginForm';

export const dynamic = 'force-dynamic';

export default function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  const devDefault = usingDefaultPassword() && process.env.NODE_ENV !== 'production';
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-edge bg-surface p-8">
        <img src="/brand/narel-mark.png" alt="" className="h-14 w-14 object-contain" />
        <p className="text-chrome mt-5 font-display text-4xl font-bold uppercase leading-none">Narel</p>
        <p className="mt-2 font-grotesk text-micro uppercase text-dim">Panel del local</p>
        <LoginForm next={searchParams.next ?? ''} />
        {devDefault && (
          <p className="mt-6 rounded-md border border-amber-400/30 bg-amber-400/10 p-3 font-grotesk text-[13px] text-amber-200">
            Modo desarrollo: la contraseña es <strong>narel</strong>. Para cambiarla, poné <code>ADMIN_PASSWORD=...</code> en <code>.env.local</code>.
          </p>
        )}
      </div>
    </div>
  );
}
