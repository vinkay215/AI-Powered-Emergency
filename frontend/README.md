# TriageFlow frontend
Next 16 + React 19; dùng component/layout primitive/token/font của Theme-Allsite.
```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm lint
pnpm check-types
pnpm build
pnpm exec playwright test
```
Frontend server gọi FastAPI qua BACKEND_API_URL. Đặt APP_ORIGIN khớp URL trình duyệt. Phiên httpOnly; backend kiểm tra RBAC mọi mutation.
