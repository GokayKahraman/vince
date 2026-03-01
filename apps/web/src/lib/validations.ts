import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().min(1, 'E-posta gerekli').email('Geçerli bir e-posta girin'),
  password: z.string().min(1, 'Şifre gerekli'),
});

export const registerSchema = z.object({
  email: z.string().min(1, 'E-posta gerekli').email('Geçerli bir e-posta girin'),
  username: z
    .string()
    .min(2, 'Kullanıcı adı en az 2 karakter olmalı')
    .max(32, 'Kullanıcı adı en fazla 32 karakter'),
  password: z
    .string()
    .min(8, 'Şifre en az 8 karakter olmalı')
    .max(128, 'Şifre en fazla 128 karakter'),
});

export const createServerSchema = z.object({
  name: z
    .string()
    .min(2, 'Sunucu adı en az 2 karakter olmalı')
    .max(80, 'Sunucu adı en fazla 80 karakter'),
  imageUrl: z
    .string()
    .max(2048)
    .optional()
    .refine(
      (v) => v === undefined || v === '' || z.string().url().safeParse(v).success,
      'Geçerli bir URL girin'
    ),
});

export const createChannelSchema = z.object({
  name: z
    .string()
    .min(2, 'Kanal adı en az 2 karakter olmalı')
    .max(80, 'Kanal adı en fazla 80 karakter'),
  type: z.enum(['TEXT', 'VOICE']),
});

export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
export type CreateServerFormData = z.infer<typeof createServerSchema>;
export type CreateChannelFormData = z.infer<typeof createChannelSchema>;
