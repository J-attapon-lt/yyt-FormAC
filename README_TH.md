# YYT Form v9.1 — GitHub Pages + Firebase

ระบบสร้าง บันทึก ค้นหา แก้ไข พิมพ์ และบันทึก PDF สำหรับแบบฟอร์ม 7 ประเภท

1. ใบขออนุมัติจ่าย
2. ใบยืมเงินทดรองจ่าย
3. ใบเบิกเงินสดย่อย
4. รายละเอียดการเคลียร์เงินทดรองจ่าย
5. HR-015 ขออนุมัติเดินทางนอกสถานที่
6. HR-016 ขอเบิกค่าใช้จ่ายเดินทาง
7. ใบส่งมอบงาน พร้อมภาพหน้างานสูงสุด 9 ภาพและลายเซ็นผู้ส่งมอบ/ผู้รับมอบ

## รูปแบบระบบ

- Source Code เก็บใน GitHub Repository
- GitHub Pages ใช้เปิดหน้าเว็บไซต์
- Push ไปสาขา `main` แล้ว GitHub Actions จะ Build และ Deploy เว็บไซต์อัตโนมัติ
- Firebase Authentication ใช้ Google Sign-In
- Cloud Firestore เก็บข้อมูลเอกสาร
- Firebase Storage เก็บภาพใบส่งมอบงาน
- อนุญาตเฉพาะ `attapon.j@ltrthailand.com`

## 1. ติดตั้งโปรแกรมบน Windows

ติดตั้งโปรแกรมต่อไปนี้:

1. Node.js รุ่น LTS: https://nodejs.org/
2. Git for Windows: https://git-scm.com/download/win

เปิด PowerShell ใหม่แล้วตรวจสอบ:

```powershell
node --version
npm --version
git --version
```

## 2. ตั้งค่า Firebase โครงการ `yyt-formdoc`

1. เข้า https://console.firebase.google.com/project/yyt-formdoc
2. Project settings > General > Your apps > เพิ่มหรือเปิด Web App
3. Authentication > Sign-in method > เปิด Google
4. Firestore Database > Create database > Production mode
5. Storage > Get started เพื่อสร้าง Bucket
6. คัดลอก Firebase Web Config สำหรับใช้สร้าง `.env` และ GitHub Secrets

### Authorized domains

หลังทราบชื่อผู้ใช้ GitHub ให้ไปที่:

```text
Firebase Console > Authentication > Settings > Authorized domains
```

เพิ่มโดเมนนี้ โดยไม่ใส่ `https://` และไม่ใส่ชื่อ Repository:

```text
GITHUB_USERNAME.github.io
```

ตัวอย่าง หากชื่อผู้ใช้คือ `attapon` ให้เพิ่ม `attapon.github.io`

## 3. ตั้งค่าและทดสอบในเครื่อง

แตก ZIP เช่น `C:\YYT_Form_GitHub_v9.1` แล้วเปิด PowerShell ในโฟลเดอร์นั้น:

```powershell
cd C:\YYT_Form_GitHub_v9.1
Copy-Item .env.example .env
notepad .env
```

กรอกค่าจริงจาก Firebase Web Config:

```env
VITE_FIREBASE_API_KEY=ค่าจริง
VITE_FIREBASE_AUTH_DOMAIN=yyt-formdoc.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=yyt-formdoc
VITE_FIREBASE_STORAGE_BUCKET=yyt-formdoc.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=ค่าจริง
VITE_FIREBASE_APP_ID=ค่าจริง
```

ห้ามใส่เครื่องหมายคำพูด ห้ามเว้นวรรคข้าง `=` และห้ามเหลือคำว่า `YOUR_...`

ติดตั้งและทดสอบ:

```powershell
npm install
npm run build
npm run dev
```

เปิด `http://localhost:5173` แล้วหยุดระบบด้วย `Ctrl+C`

## 4. Deploy Firestore และ Storage Rules ครั้งแรก

หน้าเว็บอยู่บน GitHub Pages แต่ Rules ยังต้อง Deploy ไป Firebase:

```powershell
npx firebase login
npx firebase projects:list
npx firebase use --add
```

เลือก `yyt-formdoc` และตั้ง Alias เป็น `default` จากนั้นรัน:

```powershell
npm run deploy:rules
```

คำสั่งนี้ Deploy เฉพาะ `firestore.rules` และ `storage.rules` ไม่ Deploy Firebase Hosting

หาก Firebase Storage ยังไม่ได้เปิด จะพบข้อความให้ไปกด Get started ที่หน้า Storage ต้องเปิด Storage ให้เสร็จก่อนแล้วจึงรันคำสั่งซ้ำ

## 5. สร้าง GitHub Repository

1. เข้า https://github.com/new
2. Repository name แนะนำ `yyt-form`
3. เลือก Private หรือ Public ตามต้องการ
4. ไม่ต้องเลือก Add README, `.gitignore` หรือ License
5. กด Create repository

## 6. อัปโหลด Source Code ไป GitHub

เปิด PowerShell ในโฟลเดอร์โครงการ แล้วรัน โดยเปลี่ยน `GITHUB_USERNAME` เป็นชื่อบัญชีจริง:

```powershell
git init
git branch -M main
git add .env.example .github .gitignore README.md README_TH.md firebase.json firestore.rules storage.rules index.html package.json package-lock.json public src tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts
git commit -m "Deploy YYT Form with GitHub Pages"
git remote add origin https://github.com/GITHUB_USERNAME/yyt-form.git
git push -u origin main
```

ไฟล์ `.env` ถูกป้องกันด้วย `.gitignore` และต้องไม่ Push ขึ้น GitHub

หาก Git ขอชื่อและอีเมลก่อน Commit ให้รัน:

```powershell
git config --global user.name "ชื่อของคุณ"
git config --global user.email "อีเมล GitHub ของคุณ"
```

แล้วจึงรัน `git commit` และ `git push` ใหม่

## 7. เพิ่ม GitHub Actions Secrets

ไปที่:

```text
Repository > Settings > Secrets and variables > Actions
> New repository secret
```

เพิ่ม Secret ทีละรายการให้ครบ 6 ค่า:

```text
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
```

ค่าที่ใส่คือข้อความด้านขวาของ `=` ในไฟล์ `.env` ตัวอย่าง Secret `VITE_FIREBASE_PROJECT_ID` ให้ใส่ `yyt-formdoc`

Firebase Web Config ไม่ใช่รหัสผ่าน การป้องกันข้อมูลจริงใช้ Authentication, Firestore Rules และ Storage Rules ที่รวมอยู่ในชุดนี้

## 8. เปิด GitHub Pages

1. Repository > Settings > Pages
2. Build and deployment > Source เลือก `GitHub Actions`
3. ไปแท็บ Actions
4. เปิด workflow `Deploy YYT Form to GitHub Pages`
5. หากยังไม่เริ่ม ให้กด Run workflow > Run workflow
6. รอจนงาน Build และ Deploy เป็นเครื่องหมายถูกสีเขียว

เว็บไซต์จะอยู่ที่:

```text
https://GITHUB_USERNAME.github.io/yyt-form/
```

เปิด URL แล้วเข้าสู่ระบบด้วย `attapon.j@ltrthailand.com`

## 9. Deploy หลังแก้โค้ด

เมื่อแก้โค้ด ให้ Push ไปสาขา `main` แล้ว GitHub Pages จะอัปเดตอัตโนมัติ:

```powershell
git add ชื่อไฟล์ที่แก้
git commit -m "Update YYT Form"
git push
```

หากแก้ `firestore.rules` หรือ `storage.rules` ให้ Deploy Rules เพิ่ม:

```powershell
npm run deploy:rules
```

การ Push หน้าเว็บหรือ Deploy Rules ไม่ลบข้อมูลเดิมใน Firestore และ Storage

## 10. แก้ปัญหาที่พบบ่อย

### GitHub Actions Build ไม่ผ่านและแจ้งให้ตั้งค่า Firebase

ตรวจ GitHub Secrets ทั้ง 6 ค่า ชื่อต้องตรงทุกตัวและค่าต้องไม่ว่าง จากนั้น Actions > workflow > Run workflow ใหม่

### `auth/unauthorized-domain`

Firebase Console > Authentication > Settings > Authorized domains แล้วเพิ่ม:

```text
GITHUB_USERNAME.github.io
```

### `auth/operation-not-allowed`

Firebase Console > Authentication > Sign-in method > Google > Enable

### หน้าเว็บไซต์ 404

ตรวจ Settings > Pages > Source ว่าเลือก `GitHub Actions` และตรวจว่า workflow ล่าสุดผ่าน

### เปิดเว็บไซต์แล้วเป็นหน้าขาวหรือไฟล์ 404

ชุดนี้ตั้ง Vite `base: "./"` ให้รองรับ Path ของ Repository แล้ว ให้ตรวจว่ากำลังใช้ v9.1 และ GitHub Actions ล่าสุดผ่าน

### บันทึกข้อมูลไม่ได้: `Missing or insufficient permissions`

เข้าสู่ระบบด้วยอีเมลที่กำหนดและรัน:

```powershell
npm run deploy:rules
```

### อัปโหลดภาพไม่ได้

ตรวจว่า Firebase Storage เปิดใช้งานแล้ว ค่า `VITE_FIREBASE_STORAGE_BUCKET` ถูกต้อง และ Deploy Storage Rules แล้ว
