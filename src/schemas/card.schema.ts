import { z } from 'zod';

const cardTypeValues = ['credit', 'debit'] as const;
const cardNetworkValues = ['visa', 'mastercard', 'jcb', 'unionpay', 'other'] as const;

export const cardFormSchema = z.object({
  name: z.string().trim().min(1, 'กรุณาระบุชื่อบัตร').max(100, 'ชื่อบัตรยาวเกิน 100 ตัวอักษร'),
  bankName: z.string().trim().min(1, 'กรุณาระบุชื่อธนาคารหรือผู้ออกบัตร').max(80, 'ยาวเกิน 80 ตัวอักษร'),
  cardType: z.enum(cardTypeValues),
  network: z.enum(cardNetworkValues),
  cardNumber: z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        const digits = val.replace(/\D/g, '');
        return digits.length >= 12 && digits.length <= 19;
      },
      { message: 'เลขหน้าบัตรควรมี 12–19 หลัก (หรือเว้นว่างแล้วใส่เฉพาะ 4 ตัวท้าย)' }
    ),
  last4: z.string().regex(/^\d{4}$/, 'กรุณาระบุเลขท้ายบัตร 4 หลัก (ตัวเลขเท่านั้น)'),
  holderName: z.string().trim().max(80).optional(),
  expiryMonth: z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        const n = Number(val);
        return /^\d{1,2}$/.test(val) && n >= 1 && n <= 12;
      },
      { message: 'เดือนหมดอายุต้องอยู่ระหว่าง 01–12' }
    ),
  expiryYear: z
    .string()
    .optional()
    .refine((val) => !val || /^\d{2}(\d{2})?$/.test(val), {
      message: 'ปีหมดอายุต้องเป็นตัวเลข 2 หรือ 4 หลัก (เช่น 28 หรือ 2028)',
    }),
  creditLimit: z
    .number({ message: 'กรุณาระบุวงเงินเป็นตัวเลข' })
    .min(0, 'วงเงินต้องไม่ติดลบ')
    .optional(),
  statementDay: z
    .number()
    .int()
    .min(1, 'วันสรุปยอดต้องอยู่ระหว่าง 1–31')
    .max(31, 'วันสรุปยอดต้องอยู่ระหว่าง 1–31')
    .optional(),
  dueDay: z
    .number()
    .int()
    .min(1, 'วันครบชำระต้องอยู่ระหว่าง 1–31')
    .max(31, 'วันครบชำระต้องอยู่ระหว่าง 1–31')
    .optional(),
  notes: z.string().trim().max(400).optional(),
  active: z.boolean(),
});

export const linkedServiceSchema = z.object({
  name: z.string().trim().min(1, 'กรุณาระบุชื่อแอปหรือบริการ').max(80, 'ชื่อยาวเกิน 80 ตัวอักษร'),
});

export type CardFormValues = z.infer<typeof cardFormSchema>;
