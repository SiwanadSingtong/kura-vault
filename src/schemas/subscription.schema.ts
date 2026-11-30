import { z } from 'zod';

const subscriptionCategoryValues = [
  'streaming',
  'cloud_software',
  'internet_mobile',
  'insurance',
  'credit_card',
  'tax_vehicle',
  'other',
] as const;

const billingCycleValues = ['monthly', 'quarterly', 'yearly', 'once'] as const;

export const subscriptionFormSchema = z.object({
  name: z.string().trim().min(1, 'กรุณาระบุชื่อรายการ').max(140, 'ชื่อรายการยาวเกิน 140 ตัวอักษร'),
  category: z.enum(subscriptionCategoryValues),
  amount: z
    .number({ message: 'กรุณาระบุยอดเงินเป็นตัวเลข' })
    .min(0, 'ยอดเงินต้องไม่ติดลบ'),
  billingCycle: z.enum(billingCycleValues),
  nextDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'กรุณาเลือกวันครบกำหนดให้ถูกต้อง'),
  reminderDaysBefore: z
    .number()
    .int()
    .min(0, 'จำนวนวันเตือนต้องไม่ติดลบ')
    .max(180, 'จำนวนวันเตือนสูงสุด 180 วัน'),
  autoPay: z.boolean().optional(),
  paymentMethod: z.string().trim().max(100).optional(),
  cardId: z.string().trim().optional(),
  notes: z.string().trim().max(400).optional(),
  active: z.boolean(),
});

export type SubscriptionFormValues = z.infer<typeof subscriptionFormSchema>;
