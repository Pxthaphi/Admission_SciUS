# คู่มือติดตั้งบนเซิร์ฟเวอร์

เอกสารนี้สำหรับผู้ดูแลเซิร์ฟเวอร์ หรือ AI ที่ช่วยติดตั้ง ทำตามทีละขั้นได้เลย
ก่อนเริ่ม ตรวจ [สิ่งที่เซิร์ฟเวอร์ต้องมี](README.md#สิ่งที่เซิร์ฟเวอร์ต้องมี) ให้ผ่านก่อน (RAM อย่างน้อย 4 GB)

## ภาพรวม

`docker compose up` ครั้งเดียวจะเริ่มทุกอย่างตามลำดับนี้

1. **db**: PostgreSQL ของ Supabase สร้าง role และ schema ภายในของ Supabase ตอนเปิดครั้งแรก
2. **Supabase**: `api-gw` (ประตูเข้า API และ Studio), `rest`, `auth`, `realtime`, `storage`, `imgproxy`, `meta`, `studio`
3. **migrate**: รันแล้วจบ ทำงานทุกครั้งที่ deploy
   - สร้างหรืออัปเดตตารางของเว็บ (`prisma migrate deploy`)
   - สร้างบัญชีผู้ดูแลคนแรกจาก `ADMIN_USERNAME` / `ADMIN_PASSWORD` (เฉพาะครั้งแรก ไม่แก้บัญชีที่มีอยู่)
   - เปิด Row Level Security ทุกตาราง และเพิ่มตารางเข้า Realtime
   - สร้าง bucket `admission` แบบ private แล้วทดสอบอัปโหลด แทนที่ อ่าน และลบไฟล์จริง 1 รอบ
4. **app**: เว็บ เริ่มเมื่อ `migrate` ผ่านแล้วเท่านั้น

ตารางของเว็บทั้งหมดอยู่ใน schema **`admission`** (database `postgres`) แยกจาก `public` ของ Supabase
ใน Studio → Table Editor เลือก schema `admission` เพื่อดูข้อมูล

ข้อมูลถาวรเก็บใน Docker volume ชื่อ `db-data` (ฐานข้อมูล) และ `storage-data` (ไฟล์ที่อัปโหลด)

## วิธีที่ 1: Docker Compose บนเซิร์ฟเวอร์

```bash
git clone <ลิงก์ repo> admission-web
cd admission-web
sh scripts/generate-env.sh
docker compose up -d --build
```

`generate-env.sh` จะถาม 2 อย่าง

- **ที่อยู่เว็บ** (`APP_URL`) เช่น `https://admission.example.ac.th` หรือ `http://<IP เซิร์ฟเวอร์>:3000`
- **ที่อยู่ Supabase** (`SUPABASE_PUBLIC_URL`) เช่น `https://supabase.example.ac.th` หรือ `http://<IP เซิร์ฟเวอร์>:8000`

ส่งค่าผ่านตัวแปรแทนการตอบคำถามก็ได้

```bash
APP_URL=https://admission.example.ac.th SUPABASE_PUBLIC_URL=https://supabase.example.ac.th sh scripts/generate-env.sh
```

ตรวจว่าติดตั้งสำเร็จ

```bash
docker compose ps                 # ทุกตัวควรเป็น running/healthy ส่วน migrate เป็น exited (0)
docker compose logs migrate       # ควรจบด้วย "setup: storage upload, replace, read and delete all work" และ "setup: done"
```

## วิธีที่ 2: Dokploy

1. สร้างค่าตั้งต้นก่อน บนเครื่องไหนก็ได้ที่มี `sh` และ `openssl` (เซิร์ฟเวอร์ Dokploy, macOS, Linux หรือ Git Bash บน Windows)

   ```bash
   APP_URL=https://admission.example.ac.th SUPABASE_PUBLIC_URL=https://supabase.example.ac.th \
     sh scripts/generate-env.sh --print
   ```

   คัดลอกผลลัพธ์ทั้งหมดเก็บไว้ในที่ปลอดภัย
2. ใน Dokploy: **Create Project** แล้ว **Create Service → Compose**
3. แท็บ **General**: Provider เป็น GitHub หรือ Git ใส่ลิงก์ repo และ branch, Compose Path เป็น `./docker-compose.yml`
4. แท็บ **Environment**: วางค่าจากข้อ 1 แล้วกด Save
5. แท็บ **Domains** (ถ้าใช้โดเมน)
   - โดเมนเว็บ: Service `app`, Port `3000`
   - โดเมน Supabase: Service `api-gw`, Port `8000`
   - โดเมนต้องตรงกับ `APP_URL` และ `SUPABASE_PUBLIC_URL` ที่ใส่ไว้
   - ถ้าพอร์ต 3000 หรือ 8000 บนเครื่องถูกใช้อยู่ ให้เปลี่ยน `APP_PORT` / `SUPABASE_PORT` ใน Environment เป็นพอร์ตที่ว่าง
6. กด **Deploy** แล้วดูแท็บ **Logs** ของ service `migrate` ว่าจบด้วย `setup: done`

## วิธีที่ 3: ใต้ path ย่อย (https://scidi.tsu.ac.th/scius-admission)

เฉพาะเซิร์ฟเวอร์ scidi.tsu.ac.th เซิร์ฟเวอร์อื่นและ Dokploy ใช้วิธีที่ 1 หรือ 2 โดยไม่ต้องตั้ง `NEXT_PUBLIC_BASE_PATH`

ใช้ Docker Compose v2.24.4 ขึ้นไปที่รองรับ `!reset` และตรวจสอบว่า
`main-proxy` อยู่ใน `scidi_docker_scidi_net` แล้ว คัดลอกไฟล์โปรเจกต์รวมถึง
`compose.scidi.yml` และ `scripts/scidi.sh` พร้อมแก้ส่วนของโดเมนนี้ใน
`../nginx/conf.d/default.conf` ตามไฟล์ใน workspace ตรวจสอบความแตกต่างกับไฟล์บนเซิร์ฟเวอร์ก่อนแทนที่
เก็บ .env ของเซิร์ฟเวอร์ไว้ ห้ามคัดลอก .env จากเครื่องพัฒนา

```sh
cd /var/www/scidi_docker/scius-admission
sh scripts/scidi.sh init
sh scripts/scidi.sh config --quiet
sh scripts/scidi.sh up -d --build
sh scripts/scidi.sh ps -a
docker exec main-proxy wget -S -O /dev/null http://scius-admission:3000/scius-admission
docker exec main-proxy nginx -t && docker exec main-proxy nginx -s reload
curl -fsS https://scidi.tsu.ac.th/scius-admission/api/auth/session
```

ใช้ `sh scripts/scidi.sh` แทน `docker compose` ทุกครั้งบนเครื่องนี้ เช่น
`sh scripts/scidi.sh logs --tail=100 app migrate` ตรวจว่า migrate จบด้วย exit 0 และ app healthy
สคริปต์กำหนด APP_URL และ NEXT_PUBLIC_BASE_PATH ตอน build และ run
คำสั่ง init จะสร้าง .env เฉพาะเมื่อยังไม่มีไฟล์สำหรับการติดตั้งใหม่

สคริปต์ดูแลระบบก็รันผ่านตัวนี้ เช่น `sh scripts/scidi.sh run --rm migrate bun run scripts/restore-wiped-profiles.ts`

### Supabase Studio บน HTTPS พอร์ต 8443

สคริปต์กำหนด SUPABASE_PUBLIC_URL เป็น https://scidi.tsu.ac.th:8443 โดยตรง
ตรวจว่าพอร์ตว่างและ firewall อนุญาตผู้ดูแล สร้างไฟล์ nginx/conf.d/studio-admin.allow
บนเซิร์ฟเวอร์หลัก ใส่คำสั่ง `allow 192.0.2.10;` โดยแทน IP ตัวอย่างด้วย IP ต้นทางของผู้ดูแล
หรือ CIDR ของ VPN ที่ Nginx เห็นจริง ถ้าไม่มีรายการอนุญาต Nginx จะตอบ 403
เก็บไฟล์นี้บนเซิร์ฟเวอร์ไว้เมื่ออัปเดต config

หลังอัปเดต stack ตามขั้นตอนด้านบน ให้รันจากโฟลเดอร์หลัก การเพิ่ม port จะสร้าง main-proxy ใหม่
เว็บไซต์ที่ใช้ proxy ร่วมกันอาจหยุดชั่วครู่

```sh
cd /var/www/scidi_docker
docker compose config --quiet &&
docker exec main-proxy nginx -t &&
docker compose up -d --no-deps reverse-proxy
```

จากเครื่องที่ได้รับอนุญาต เรียก `curl -I https://scidi.tsu.ac.th:8443/`
ควรได้ 401 พร้อม Basic challenge ก่อนเข้าสู่ระบบด้วย DASHBOARD_USERNAME และ DASHBOARD_PASSWORD
ใน .env ของ scius-admission พอร์ตนี้ส่งต่อไปยัง Supabase Gateway ซึ่งให้บริการ API ด้วย
เมื่อแก้เฉพาะรายการ IP ใช้ `docker exec main-proxy nginx -t && docker exec main-proxy nginx -s reload`
ทดสอบล็อกอินทั้งสองบทบาท เปิดเอกสาร และออกจากระบบก่อนเปิดรับสมัคร

## โดเมนและ HTTPS

ถ้าไม่ได้ใช้ Dokploy ให้ตั้ง reverse proxy (Nginx, Caddy, Traefik) ชี้

- โดเมนเว็บ → `127.0.0.1:3000`
- โดเมน Supabase → `127.0.0.1:8000` (ต้องส่งต่อ WebSocket ด้วย เพื่อให้ Realtime ใช้ได้)

ตัวอย่าง Caddy

```
admission.example.ac.th {
  reverse_proxy 127.0.0.1:3000
}
supabase.example.ac.th {
  reverse_proxy 127.0.0.1:8000
}
```

เปลี่ยนที่อยู่ภายหลัง: แก้ `APP_URL` / `SUPABASE_PUBLIC_URL` ใน `.env` แล้วรัน `docker compose up -d --build` (ต้อง build ใหม่ เพราะที่อยู่ Supabase ถูกฝังในโค้ดฝั่งเบราว์เซอร์)

## Supabase Studio (หน้าจัดการข้อมูล)

เปิด `SUPABASE_PUBLIC_URL` ในเบราว์เซอร์ เข้าด้วย `DASHBOARD_USERNAME` / `DASHBOARD_PASSWORD` จาก `.env`
ดูและแก้ข้อมูลในตาราง, ดูไฟล์ใน Storage (bucket `admission`), รัน SQL ได้ตามปกติ

## ความปลอดภัยที่ตั้งไว้ให้แล้ว

- **ตารางอยู่ใน schema `admission` ซึ่ง REST API ของ Supabase ไม่เปิดให้เรียก** คนที่มีแค่ anon key (ซึ่งเปิดเผยได้) เข้าถึงตารางผ่าน API ไม่ได้
- **Row Level Security เปิดทุกตารางอีกชั้น** ทั้งใน `admission` และ `public`
  ตัวเว็บเชื่อมฐานข้อมูลโดยตรงในฐานะเจ้าของตาราง จึงไม่ได้รับผลกระทบ
- **Bucket `admission` เป็น private** ไฟล์เปิดได้ผ่านเว็บที่ `/api/files/...` เท่านั้น
  นักเรียนเปิดได้เฉพาะไฟล์ของตัวเอง เจ้าหน้าที่เปิดได้ทั้งหมด
- **ไม่มีรหัสผ่านตายตัวในโค้ด** ทุกรหัสสุ่มใหม่ตอนรัน `generate-env.sh`
- **พอร์ตที่เปิดออกนอกเครื่อง** มีแค่เว็บ (3000) กับ gateway ของ Supabase (8000) ฐานข้อมูลไม่เปิดออกนอก

## Realtime

ตารางของเว็บ (ยกเว้น `Admin`) อยู่ใน publication `supabase_realtime` แล้ว การเพิ่ม แก้ไข ลบ จะถูกส่งออกทาง Realtime

- โค้ดฝั่งเซิร์ฟเวอร์ที่ใช้ service role key รับได้ทันที
- ถ้าจะให้เบราว์เซอร์ฟังด้วย anon key ต้องให้สิทธิ์อ่าน schema และตารางนั้น แล้วเพิ่ม policy เพราะ RLS เปิดอยู่ ตัวอย่าง (รันใน Studio → SQL Editor):

  ```sql
  grant usage on schema admission to anon;
  grant select on admission."SystemSetting" to anon;
  create policy "realtime read" on admission."SystemSetting" for select to anon using (true);
  ```

  ฝั่งเบราว์เซอร์ระบุ `schema: "admission"` ตอน subscribe

  เพิ่มเฉพาะตารางที่ไม่มีข้อมูลส่วนตัวเท่านั้น

## อัปเดตเวอร์ชัน

```bash
git pull
docker compose up -d --build
```

`migrate` จะรัน migration ใหม่ให้เองก่อนเว็บเริ่ม ข้อมูลเดิมยังอยู่
ใน Dokploy แค่กด Deploy ใหม่ (หรือเปิด Auto Deploy)
ถ้าเวอร์ชันใหม่มีสคริปต์ที่ต้องรันครั้งเดียว จะบอกไว้ในหัวข้อ "สคริปต์ดูแลระบบ" ของ [README.md](README.md) รันด้วย `docker compose run --rm migrate bun run scripts/<ชื่อไฟล์>`

## สำรองและกู้คืนข้อมูล

วิธีนี้หยุดระบบราว 1 นาทีแล้วคัดลอก volume ทั้งก้อน ได้ข้อมูลที่ตรงกันทั้งฐานข้อมูลและไฟล์ ควรตั้ง cron ช่วงกลางคืนทุกวัน และคัดลอกโฟลเดอร์ `backup/` ไปเก็บนอกเครื่องด้วย
รันในโฟลเดอร์โปรเจกต์ (ที่มี `docker-compose.yml`)

```bash
mkdir -p backup && D=$(date +%F)
docker compose stop
docker run --rm --volumes-from "$(docker compose ps -aq db)" -v "$PWD/backup":/out alpine \
  tar czf /out/db-$D.tar.gz -C / var/lib/postgresql/data etc/postgresql-custom
docker run --rm --volumes-from "$(docker compose ps -aq storage)" -v "$PWD/backup":/out alpine \
  tar czf /out/storage-$D.tar.gz -C / var/lib/storage
docker compose start
cp .env backup/env-$D
```

กู้คืน (แทนที่ข้อมูลปัจจุบันทั้งหมดด้วยชุดที่สำรองไว้ ใช้ `.env` ชุดเดียวกับตอนสำรอง)

```bash
D=2026-01-31   # วันที่ของไฟล์ที่จะกู้
docker compose stop
docker run --rm --volumes-from "$(docker compose ps -aq db)" -v "$PWD/backup":/in alpine sh -c \
  "find /var/lib/postgresql/data /etc/postgresql-custom -mindepth 1 -delete && tar xzf /in/db-$D.tar.gz -C /"
docker run --rm --volumes-from "$(docker compose ps -aq storage)" -v "$PWD/backup":/in alpine sh -c \
  "find /var/lib/storage -mindepth 1 -delete && tar xzf /in/storage-$D.tar.gz -C /"
docker compose start
```

เก็บ `.env` ไว้คู่กับไฟล์สำรองเสมอ ถ้าไม่มี `.env` ชุดเดิม จะกู้คืนข้อมูลไม่ได้
แนะนำให้ลองกู้คืนบนเครื่องทดสอบสักครั้ง ก่อนต้องใช้จริง

## ข้อควรระวัง

- **อย่ารัน `generate-env.sh` ใหม่บนเครื่องที่มีข้อมูลแล้ว** ฐานข้อมูลจำรหัสผ่านชุดแรกไว้ สคริปต์จะไม่ยอมเขียนทับ `.env` ที่มีอยู่ เว้นแต่สั่ง `--force`
- **`POSTGRES_PASSWORD` ใช้ได้เฉพาะตัวอักษรและตัวเลข** เพราะถูกใส่ในลิงก์เชื่อมต่อฐานข้อมูล (สคริปต์สุ่มให้ถูกรูปแบบอยู่แล้ว)
- **ล้างทุกอย่างเพื่อเริ่มใหม่** (ข้อมูลและไฟล์หายหมด): `docker compose down -v` แล้วลบ `.env`
- ถ้าวันหนึ่งจะชี้เว็บไปที่ฐานข้อมูลรุ่นเก่า (ตารางอยู่ใน `public` และไม่ได้สร้างจาก migration ชุดนี้) ต้องย้ายตารางเข้า schema `admission` ก่อน แล้วจึงบอก Prisma ว่า migration แรกถูกใช้แล้ว ทำครั้งเดียว และสำรองข้อมูลก่อนเสมอ

  ```sql
  begin;
  create schema if not exists admission;
  do $$ declare r record; begin
    for r in select tablename from pg_tables where schemaname = 'public'
             and tablename in ('Admin','Student','Document','DocumentReview','ExamEligibility','ExamRoom',
                               'ExamResult','Enrollment','AuditLog','ReserveCallRound','SystemSetting') loop
      execute format('alter table public.%I set schema admission', r.tablename);
    end loop;
    for r in select t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace
             where n.nspname = 'public' and t.typname in ('AdminRole','DocumentType','ReviewStatus',
               'EligibilityStatus','ExamResultStatus','FeeOption','ConfirmationStatus') loop
      execute format('alter type public.%I set schema admission', r.typname);
    end loop;
  end $$;
  commit;
  ```

  จากนั้นรัน `bunx prisma migrate resolve --applied 0_init` กับฐานข้อมูลนั้น

## แก้ปัญหา

| อาการ | สาเหตุที่พบบ่อย / วิธีแก้ |
|---|---|
| `required variable POSTGRES_PASSWORD is missing` | ยังไม่ได้สร้าง `.env` ให้รัน `sh scripts/generate-env.sh` (Dokploy: วางค่าในแท็บ Environment) |
| build ค้างหรือ `Killed` ตอน `next build` | RAM ไม่พอ เพิ่ม swap หรือ RAM แล้ว deploy ใหม่ |
| `app` ไม่เริ่ม, `migrate` เป็น exited (1) | ดู `docker compose logs migrate` บรรทัดสุดท้ายบอกขั้นที่ล้ม |
| `migrate` ล้มที่ `ADMIN_PASSWORD must be at least 8 characters` | ตั้ง `ADMIN_PASSWORD` ให้ยาว 8 ตัวขึ้นไป |
| `storage is not reachable` | ดู `docker compose logs storage api-gw` มักเป็นเพราะ storage ยังเริ่มไม่เสร็จหรือ `SERVICE_ROLE_KEY` ไม่ตรงกับ `JWT_SECRET` (อย่าแก้ค่าเหล่านี้ทีละตัว) |
| เข้าเว็บได้แต่เข้าสู่ระบบแล้วเด้งกลับ | `APP_URL` ไม่ตรงกับที่อยู่ที่เปิดจริง แก้ใน `.env` แล้ว `docker compose up -d` |
| พอร์ตชน (`port is already allocated`) | เปลี่ยน `APP_PORT` / `SUPABASE_PORT` ใน `.env` |
