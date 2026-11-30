import { z } from 'zod';

const bookmarkCategoryValues = [
  'finance_tax',
  'work_tools',
  'reading_ref',
  'personal_portal',
  'other',
] as const;

const documentCategoryValues = [
  'insurance',
  'identity',
  'warranty_receipt',
  'contract_tax',
  'other',
] as const;

const noteCategoryValues = [
  'identity',
  'bank_account',
  'medical_insurance',
  'home_access',
  'recovery_key',
  'general',
] as const;

const validUrlRefinement = (val: string) => {
  try {
    const normalized = val.startsWith('http') ? val : `https://${val}`;
    new URL(normalized);
    return true;
  } catch {
    return false;
  }
};

export const bookmarkFormSchema = z.object({
  title: z.string().trim().min(1, 'กรุณาระบุชื่อลิงก์').max(160, 'ชื่อลิงก์ยาวเกิน 160 ตัวอักษร'),
  url: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุ URL เว็บไซต์')
    .refine(validUrlRefinement, { message: 'รูปแบบ URL ไม่ถูกต้อง (เช่น https://example.com)' }),
  category: z.enum(bookmarkCategoryValues),
  tags: z.array(z.string()).optional(),
  notes: z.string().trim().max(400).optional(),
  pinned: z.boolean().optional(),
});

export const documentFormSchema = z.object({
  title: z.string().trim().min(1, 'กรุณาระบุชื่อเอกสาร').max(160, 'ชื่อเอกสารยาวเกิน 160 ตัวอักษร'),
  category: z.enum(documentCategoryValues),
  externalUrl: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || validUrlRefinement(val), {
      message: 'รูปแบบลิงก์ไฟล์ภายนอกไม่ถูกต้อง',
    }),
  expiryDate: z
    .string()
    .optional()
    .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: 'รูปแบบวันหมดอายุไม่ถูกต้อง',
    }),
  linkedAssetId: z.string().optional(),
  notes: z.string().trim().max(400).optional(),
});

export const noteFormSchema = z.object({
  title: z.string().trim().min(1, 'กรุณาระบุหัวข้อบันทึก').max(140, 'หัวข้อยาวเกิน 140 ตัวอักษร'),
  category: z.enum(noteCategoryValues),
  quickCopyValue: z.string().trim().max(240).optional(),
  content: z.string().trim().max(2000, 'รายละเอียดบันทึกยาวเกิน 2,000 ตัวอักษร'),
  isSensitive: z.boolean(),
  pinned: z.boolean().optional(),
});

export type BookmarkFormValues = z.infer<typeof bookmarkFormSchema>;
export type DocumentFormValues = z.infer<typeof documentFormSchema>;
export type NoteFormValues = z.infer<typeof noteFormSchema>;
