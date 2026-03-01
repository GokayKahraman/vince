import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMe, useLogin } from '@/api/queries';
import { loginSchema, type LoginFormData } from '@/lib/validations';

const inputClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50';
const errorClass = 'mt-1 text-sm text-destructive';

export default function Login() {
  const { data: me } = useMe();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');
  const login = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (me?.user) navigate(redirect && redirect.startsWith('/') ? redirect : '/channels', { replace: true });
  }, [me, navigate, redirect]);

  const onSubmit = (data: LoginFormData) => {
    login.mutate(data, {
      onSuccess: () => navigate(redirect && redirect.startsWith('/') ? redirect : '/channels', { replace: true }),
    });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-4">
      <h1 className="text-2xl font-semibold">Vince’e giriş yap</h1>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex w-full max-w-sm flex-col gap-4"
      >
        <div>
          <label htmlFor="login-email" className="sr-only">
            E-posta
          </label>
          <input
            id="login-email"
            type="email"
            placeholder="E-posta"
            autoComplete="email"
            className={inputClass}
            {...register('email')}
          />
          {errors.email && (
            <p className={errorClass} role="alert">
              {errors.email.message}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="login-password" className="sr-only">
            Şifre
          </label>
          <input
            id="login-password"
            type="password"
            placeholder="Şifre"
            autoComplete="current-password"
            className={inputClass}
            {...register('password')}
          />
          {errors.password && (
            <p className={errorClass} role="alert">
              {errors.password.message}
            </p>
          )}
        </div>
        {login.isError && (
          <p className="text-sm text-destructive" role="alert">
            {(login.error as Error).message}
          </p>
        )}
        <button
          type="submit"
          disabled={login.isPending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {login.isPending ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>
      </form>
      <p className="text-sm text-muted-foreground">
        Hesabın yok mu?{' '}
        <Link
          to={redirect ? `/register?redirect=${encodeURIComponent(redirect)}` : '/register'}
          className="text-primary underline"
        >
          Kayıt ol
        </Link>
      </p>
    </div>
  );
}
