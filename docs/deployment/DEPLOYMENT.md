# Hướng dẫn chạy và triển khai

## Chạy local trên Windows

1. Cài Node.js theo `.nvmrc`, Python theo `.python-version` và PostgreSQL 16.
2. Tạo `.env` từ `.env.example`; điền mật khẩu và khóa bí mật tại máy local.
3. Cài backend: `python -m pip install -r backend/requirements.txt`.
4. Chạy `run-project.bat`, chọn frontend, backend hoặc cả hai. Launcher kiểm tra dịch vụ PostgreSQL và tự chạy `npm i` khi frontend chưa có dependency.

Frontend: `http://localhost:3000`. Backend Swagger: `http://localhost:8000/docs`.

## Docker Compose

`docker compose up --build` chạy frontend và backend. Compose không tạo container PostgreSQL; backend kết nối PostgreSQL đang chạy trên host. Cấu hình bí mật chỉ đặt trong `.env`, không ghi vào image hoặc repository.

## Kiểm tra

```powershell
cd backend
python -m pytest -q

cd ..\frontend
npm run lint
npm run build
```

Migration chỉ chạy có chủ đích bằng `scripts/apply-database-migration.ps1`. Không chạy file trong `database/archive/`.

