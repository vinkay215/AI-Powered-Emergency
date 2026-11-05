# Sơ đồ thành phần

```mermaid
flowchart LR
  U[Người dùng] --> N[Next.js App Router]
  N --> A[Auth routes và proxy]
  A --> F[FastAPI /api/v1]
  F --> R[Dependencies và RBAC]
  R --> P[Repository nghiệp vụ]
  P --> D[(PostgreSQL 16)]
  F --> S[Rule-based ESI và NLP regex]
```

Không có dịch vụ AI hoặc hàng đợi thông điệp tách riêng trong runtime hiện tại.

