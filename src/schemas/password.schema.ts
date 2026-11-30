import { z } from 'zod';

const passwordCategoryValues = [
  'banking',
  'work',
  'social',
  'shopping',
  'wifi_device',
  'other',
] as const;

export const passwordFormSchema = z.object({
  title: z.string().trim().min(1, 'กรุณาระบุชื่อบริการหรือบัญชี').max(120, 'ชื่อยาวเกิน 120 ตัวอักษร'),
  username: z.string().trim().max(160, 'ชื่อผู้ใช้ยาวเกิน 160 ตัวอักษร'),
  password: z.string().min(1, 'กรุณาระบุรหัสผ่านหรือ PIN'),
  url: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const normalized = val.startsWith('http') ? val : `https://${val}`;
          new URL(normalized);
          return true;
        } catch {
          return false;
        }
      },
      { message: 'รูปแบบ URL ไม่ถูกต้อง (เช่น https://example.com)' }
    ),
  category: z.enum(passwordCategoryValues),
  notes: z.string().trim().max(500, 'หมายเหตุยาวเกิน 500 ตัวอักษร').optional(),
  pinned: z.boolean().optional(),
});

export type PasswordFormValues = z.infer<typeof passwordFormSchema>;
