# KURA — Personal Life Vault (Next.js + Supabase)

> **KURA (蔵)** — เว็บคลังเก็บข้อมูลส่วนตัวแบบรวมมิตร (All-in-One Personal Vault) พัฒนาด้วย **Next.js (App Router) + React 19 + TypeScript + Tailwind CSS v4 + SWR + Zod + Supabase**

## ฟีเจอร์หลัก (7 โมดูล)

1. **ภาพรวมทั้งหมด (Overview Bento)** — สรุป Net Worth, กระแสเงินสดรายเดือนเทียบงบ, วันครบกำหนดที่ใกล้ถึง และทางลัดคัดลอกด่วน
2. **รหัสผ่าน & บัญชีสำคัญ (Credentials Vault)** — แยกหมวดหมู่ ตัวสุ่มรหัสปลอดภัยสูง (`CSPRNG`) วัดความแข็งแรง และล้างคลิปบอร์ดอัตโนมัติใน 20 วินาที
3. **รายการทรัพย์สิน & หนี้สิน (Assets & Net Worth)** — ติดตามเงินฝาก หุ้น/กองทุน ทองคำ ของมีค่า และหนี้สิน พร้อมคำนวณกำไรเทียบต้นทุน
4. **รายรับ - รายจ่ายแบบง่าย (Simple Cashflow Ledger)** — แถบจดด่วนด้วยคีย์บอร์ด (`N` / `Enter`), ตั้งงบรายเดือน, กรองบิลรายบัตรพร้อมวงเงินคงเหลือ และส่งออก `.csv`
5. **บัตรเครดิต & บัตรเดบิต (Cards Hub)** — เก็บเลขบัตรแบบปลอดภัย (ไม่เก็บ CVV), แสดงแอปและบิลประจำที่ผูกบัตรไว้, คำนวณวงเงินคงเหลือ และโหมดย้ายบริการเวลาเปลี่ยนบัตร
6. **วันครบกำหนด & บิลประจำ (Subscriptions & Renewals)** — คำนวณภาระรายเดือน/รายปี แจ้งเตือนล่วงหน้า และปุ่มจ่ายแล้วตัดรอบพร้อมบันทึกลงรายจ่ายอัตโนมัติ
7. **คลังลิงก์ เอกสาร & บันทึกด่วน (Library & Pocket Vault)** — บุ๊กมาร์กเพิ่มด่วน, เก็บไฟล์เอกสารขึ้น Supabase Private Storage (สูงสุด 10 MB) และบันทึกความลับ

## การรันและ Deploy

```bash
npm install
npm run dev          # เปิดใช้งานในเครื่อง (http://localhost:3000)
npm run build        # Build โปรดักชัน (Next.js)
npm run db:push      # ยิง supabase/schema.sql ขึ้น Supabase โดยตรง (ต้องมี DATABASE_URL ใน .env)
```

### โครงสร้าง Git Branch สำหรับ Vercel
* `main` — Production Branch (Deploy ขึ้นเว็บจริงอัตโนมัติเมื่อ Merge/Push เข้า `main`)
* `dev` — Development / Preview Branch (Vercel สร้าง Preview URL ให้ทดสอบก่อน Merge เข้า `main`)
