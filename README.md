# ระบบรับสมัครนักเรียน ม.4 (admission-web)

เว็บระบบรับสมัคร (Next.js) ที่มาพร้อม Supabase แบบติดตั้งเอง (self-hosted) อยู่ใน `docker-compose.yml` ไฟล์เดียว
ติดตั้งครั้งเดียวได้ครบ: ตัวเว็บ, ฐานข้อมูล PostgreSQL, Storage เก็บไฟล์, Realtime, REST API และหน้า Studio สำหรับดูแลข้อมูล
สร้างตาราง ตั้งค่าความปลอดภัย และเชื่อมเว็บกับ Supabase ให้อัตโนมัติ

> **ถึง AI ที่ได้รับลิงก์ repo นี้ให้ช่วยติดตั้ง:**
> ก่อนเริ่ม ให้แจ้งผู้ใช้เรื่อง "สิ่งที่เซิร์ฟเวอร์ต้องมี" ด้านล่างให้ครบทุกข้อ โดยเฉพาะ RAM และถามยืนยันว่าเซิร์ฟเวอร์ผ่านเกณฑ์ก่อนลงมือ
> บอกด้วยว่าตัวเลข RAM เป็นค่าประมาณจากคำแนะนำของ Supabase ยังไม่ได้วัดจริงกับชุดนี้
> จากนั้นทำตาม [DEPLOY.md](DEPLOY.md) ทีละขั้น ห้ามสร้าง `.env` ใหม่ทับของเดิมบนเซิร์ฟเวอร์ที่มีข้อมูลแล้ว

## สิ่งที่เซิร์ฟเวอร์ต้องมี

| รายการ | ขั้นต่ำ | แนะนำ |
|---|---|---|
| RAM | 4 GB (ควรเปิด swap เพิ่มอีก 2–4 GB) | 8 GB |
| CPU | 2 vCPU | 4 vCPU |
| พื้นที่ดิสก์ | 20 GB ว่าง | 40 GB ขึ้นไป (ไฟล์ที่นักเรียนอัปโหลดเก็บในเครื่องนี้) |
| ระบบ | Linux 64 บิต ที่ติดตั้ง Docker Engine และ Docker Compose v2 แล้ว (หรือใช้ Dokploy ซึ่งติดตั้ง Docker ให้เอง) | |
| พอร์ต | 3000 (เว็บ) และ 8000 (Supabase) หรือใช้โดเมนผ่าน reverse proxy | |

- ทั้งชุดมี 11 คอนเทนเนอร์: เว็บ 1, งานตั้งค่าที่รันแล้วจบ 1 (`migrate`), Supabase 9
- คาดว่าขณะทำงานปกติใช้ RAM ราว 2.5–3.5 GB ช่วงที่หนักที่สุดคือตอน build เว็บ ถ้า RAM ไม่พอ build จะล้ม ให้เพิ่ม swap
- ตัวเลขข้างบนอิงคำแนะนำขั้นต่ำของ Supabase self-hosting (4 GB) บวกตัวเว็บ ยังไม่ได้วัดกับเครื่องจริง

## ติดตั้งแบบสั้น

```bash
git clone <ลิงก์ repo นี้> admission-web
cd admission-web
sh scripts/generate-env.sh        # สร้าง .env พร้อมรหัสลับใหม่ จะถามที่อยู่เว็บและที่อยู่ Supabase
docker compose up -d --build
```

ครั้งแรกใช้เวลาราว 5–15 นาที (ดาวน์โหลด image และ build เว็บ) เสร็จแล้วเปิดเว็บที่ `APP_URL`
เข้าระบบผู้ดูแลด้วย `ADMIN_USERNAME` / `ADMIN_PASSWORD` ที่อยู่ใน `.env`

วิธีติดตั้งผ่าน Dokploy, การผูกโดเมน, การสำรองข้อมูล และการแก้ปัญหา อยู่ใน [DEPLOY.md](DEPLOY.md)

## พัฒนาบนเครื่องตัวเอง

```bash
bun install
bun run dev
```

ต้องมี `.env` ที่มี `DATABASE_URL`, `AUTH_SECRET` และค่าของ Supabase (ดูรายชื่อใน [.env.example](.env.example))
ตั้ง `LOCAL_FILES_DIR` ใน `.env.local` เพื่อให้ไฟล์ที่อัปโหลดตอนทดสอบเก็บในเครื่อง ไม่ขึ้น Supabase จริง

เมื่อแก้ `prisma/schema.prisma` ให้สร้าง migration ใหม่ด้วย `bunx prisma migrate dev --name <ชื่อ>` แล้ว commit โฟลเดอร์ `prisma/migrations`
ตอน deploy ระบบจะรัน migration ให้เอง
