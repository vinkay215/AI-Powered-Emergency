# Backend
Xem README ở root cho setup/configuration. Tại thư mục backend:
```powershell
python -m pip install -r requirements.txt
python -m alembic upgrade head
python -m app.cli seed
python -m uvicorn app.main:app --reload
python -m pytest -q
```
Mọi nghiệp vụ mới đi qua app/api/routes.py → services/repositories → SQLAlchemy. Model chỉ dùng nghiên cứu/demo.
