# Sơ đồ triển khai

```mermaid
flowchart TB
  B[Browser :3000] --> FE[Next.js :3000]
  FE --> BE[FastAPI :8000]
  BE --> PG[(PostgreSQL :5432\nai_emergency / ai_emergency_research)]
```

Local launcher mở frontend/backend trong các cửa sổ PowerShell và dùng PostgreSQL cài trên máy. Docker Compose đóng gói frontend/backend nhưng vẫn kết nối PostgreSQL trên host qua `host.docker.internal`.

