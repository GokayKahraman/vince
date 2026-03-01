import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMe, useRegister } from '@/api/queries';
import { registerSchema, type RegisterFormData } from '@/lib/validations';

const inputClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50';
const errorClass = 'mt-1 text-sm text-destructive';

export default function Register() {
  const { data: me } = useMe();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');
  const register = useRegister();

  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', username: '', password: '' },
  });

  useEffect(() => {
    if (me?.user) navigate(redirect && redirect.startsWith('/') ? redirect : '/channels', { replace: true });
  }, [me, navigate, redirect]);

  const onSubmit = (data: RegisterFormData) => {
    register.mutate(data, {
      onSuccess: () => navigate(redirect && redirect.startsWith('/') ? redirect : '/channels', { replace: true }),
    });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-4">
      <h1 className="text-2xl font-semibold">Hesap oluştur</h1>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex w-full max-w-sm flex-col gap-4"
      >
        <div>
          <label htmlFor="register-email" className="sr-only">
            E-posta
          </label>
          <input
            id="register-email"
            type="email"
            placeholder="E-posta"
            autoComplete="email"
            className={inputClass}
            {...registerField('email')}
          />
          {errors.email && (
            <p className={errorClass} role="alert">
              {errors.email.message}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="register-username" className="sr-only">
            Kullanıcı adı
          </label>
          <input
            id="register-username"
            type="text"
            placeholder="Kullanıcı adı"
            autoComplete="username"
            className={inputClass}
            {...registerField('username')}
          />
          {errors.username && (
            <p className={errorClass} role="alert">
              {errors.username.message}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="register-password" className="sr-only">
            Şifre
          </label>
          <input
            id="register-password"
            type="password"
            placeholder="Şifre (en az 8 karakter)"
            autoComplete="new-password"
            className={inputClass}
            {...registerField('password')}
          />
          {errors.password && (
            <p className={errorClass} role="alert">
              {errors.password.message}
            </p>
          )}
        </div>
        {register.isError && (
          <p className="text-sm text-destructive" role="alert">
            {(register.error as Error).message}
          </p>
        )}
        <button
          type="submit"
          disabled={register.isPending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {register.isPending ? 'Hesap oluşturuluyor…' : 'Kayıt ol'}
        </button>
      </form>
      <p className="text-sm text-muted-foreground">
        Zaten hesabın var mı?{' '}
        <Link
          to={redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login'}
          className="text-primary underline"
        >
          Giriş yap
        </Link>
      </p>
    </div>
  );
}
