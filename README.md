# Students Manager

Hệ thống giám sát học sinh online gồm 3 thành phần.

## Khởi động nhanh

### 1. Chạy Server
```bash
cd server
npm install
node index.js
```
Server chạy tại: http://localhost:3000
Dashboard: http://localhost:3000/dashboard

**Đăng nhập Dashboard:** `admin` / `admin123`
> Thay đổi trong `server/.env`

### 2. Chạy Electron Client (máy học sinh)
```bash
cd client
npm install
npm start
```

## Cấu trúc dự án
```
students-manager/
├── server/          # Node.js + Express + Socket.io
├── dashboard/       # Admin Web Dashboard (served bởi server)
└── client/          # Electron App cho học sinh
```

## Build Client thành .exe
```bash
cd client
npm run build
# Output: client/dist/Students Manager Setup.exe
```
