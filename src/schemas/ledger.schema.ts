import { z } from 'zod';

const transactionTypeValues = ['income', 'expense'] as const;
const transactionCategoryValues = [
  'food',
  'transport',
  'bills',
  'shopping',
  'health',
  'entertainment',
  'saving',
  'salary',
  'freelance',
  'dividend',
  'other',
] as const;

export const transactionFormSchema = z.object({
  type: z.enum(transactionTypeValues),
  amount: z
    .number({ message: 'กรุณาระบุจำนวนเงินเป็นตัวเลข' })
    .positive('จำนวนเงินต้องมากกว่า 0 บาท'),
  category: z.enum(transactionCategoryValues),
  title: z.string().trim().max(140, 'ชื่อรายการยาวเกิน 140 ตัวอักษร'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'กรุณาเลือกวันที่ให้ถูกต้อง'),
  cardId: z.string().trim().optional(),
  note: z.string().trim().max(300, 'หมายเหตุยาวเกิน 300 ตัวอักษร').optional(),
});

export const monthlyBudgetSchema = z.object({
  monthlyBudget: z
    .number({ message: 'กรุณาระบุงบประมาณเป็นตัวเลข' })
    .min(0, 'งบประมาณต้องไม่ติดลบ'),
});

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;
export type MonthlyBudgetValues = z.infer<typeof monthlyBudgetSchema>;
