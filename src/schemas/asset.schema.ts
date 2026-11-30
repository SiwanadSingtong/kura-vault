import { z } from 'zod';

const assetCategoryValues = ['cash', 'investment', 'property', 'valuables', 'liability'] as const;

export const assetFormSchema = z.object({
  name: z.string().trim().min(1, 'กรุณาระบุชื่อทรัพย์สินหรือรายการ').max(140, 'ชื่อยาวเกิน 140 ตัวอักษร'),
  category: z.enum(assetCategoryValues),
  currentValue: z
    .number({ message: 'กรุณาระบุมูลค่าเป็นตัวเลข' })
    .min(0, 'มูลค่าต้องไม่ติดลบ'),
  costBasis: z
    .number({ message: 'กรุณาระบุต้นทุนเป็นตัวเลข' })
    .min(0, 'ต้นทุนต้องไม่ติดลบ')
    .optional(),
  institutionOrLocation: z.string().trim().max(120, 'ยาวเกิน 120 ตัวอักษร').optional(),
  identifier: z.string().trim().max(100, 'รหัสอ้างอิงยาวเกิน 100 ตัวอักษร').optional(),
  notes: z.string().trim().max(500, 'หมายเหตุยาวเกิน 500 ตัวอักษร').optional(),
  pinned: z.boolean().optional(),
});

export type AssetFormValues = z.infer<typeof assetFormSchema>;
