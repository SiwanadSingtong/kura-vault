import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

// Load simple KEY=VALUE pairs from .env without requiring extra dotenv package
function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  const rootDir = process.cwd();
  loadDotEnv(path.join(rootDir, '.env.local'));
  loadDotEnv(path.join(rootDir, '.env'));

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error(
      '\n[KURA DB Push] ไม่พบค่า DATABASE_URL ในไฟล์ .env\n' +
        'กรุณาคัดลอก Connection String (URI) จาก Supabase Dashboard -> Connect -> Direct / Session pooler\n' +
        'แล้วเพิ่มบรรทัด DATABASE_URL=postgresql://... ในไฟล์ .env จากนั้นรัน npm run db:push อีกครั้ง\n'
    );
    process.exit(1);
  }

  const schemaPath = path.join(rootDir, 'supabase', 'schema.sql');
  if (!fs.existsSync(schemaPath)) {
    console.error(`[KURA DB Push] ไม่พบไฟล์ ${schemaPath}`);
    process.exit(1);
  }

  const sql = fs.readFileSync(schemaPath, 'utf8');
  const client = new Client({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    console.log('[KURA DB Push] กำลังเชื่อมต่อ Supabase PostgreSQL...');
    await client.connect();
    console.log('[KURA DB Push] กำลังอัปเดตตาราง, RLS, Storage Bucket และ RPC search_user_vault...');
    await client.query(sql);
    console.log('[KURA DB Push] อัปเดต supabase/schema.sql ขึ้น Supabase สำเร็จเรียบร้อย!');
  } catch (err) {
    console.error('[KURA DB Push] เกิดข้อผิดพลาด:', err instanceof Error ? err.message : err);
    process.exit(1);
  } finally {
    await client.end().catch(() => {});
  }
}

main();
