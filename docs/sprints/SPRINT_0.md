Được. Nếu bạn muốn **Sprint 0 thật sự đủ chi tiết để làm tài liệu Scrum/Capstone**, mình sẽ mở rộng nó thành một file `.md` có **mục tiêu, phạm vi, task, deliverable, công cụ, cấu trúc source code, Git, database, AI, UI/UX, tiêu chí hoàn thành và phân công**.

Bạn có thể copy toàn bộ nội dung dưới đây vào file:

`SPRINT_0_PROJECT_INITIATION.md`

````md
# SPRINT 0 – PROJECT INITIATION & SETUP

## Dự án

**Tên đề tài:**  
Hệ thống phân loại bệnh nhân cấp cứu và điều phối luồng bệnh nhân bằng AI

**Tên tiếng Anh:**  
AI-Based Emergency Patient Triage and Patient Flow Management System

**Loại dự án:**  
Capstone Project

**Phương pháp phát triển:**  
Scrum

**Thời gian dự kiến:**  
12 tuần

**Sprint 0:**  
Tuần 1

**Sprint chính:**  
Sprint 1 → Sprint 6

---

# 1. SPRINT GOAL

Chuẩn bị đầy đủ yêu cầu, phạm vi, kiến trúc hệ thống, cơ sở dữ liệu, giao diện, môi trường phát triển, công cụ quản lý source code và kế hoạch phát triển AI để nhóm có thể bắt đầu Sprint 1 mà không còn các vấn đề lớn về thiết kế hoặc môi trường.

Sprint 0 tập trung vào:

1. Phân tích bài toán.
2. Xác định phạm vi hệ thống.
3. Xác định người dùng và vai trò.
4. Xây dựng Product Backlog.
5. Xây dựng User Story.
6. Xây dựng Working Agreement.
7. Xây dựng Definition of Done.
8. Thiết kế kiến trúc hệ thống.
9. Thiết kế cơ sở dữ liệu.
10. Thiết kế giao diện sơ bộ.
11. Setup Frontend.
12. Setup Backend.
13. Setup Database.
14. Setup môi trường Machine Learning.
15. Chuẩn bị Dataset.
16. Thiết lập Git/GitHub.
17. Chuẩn bị Sprint 1.

---

# 2. PROJECT VISION

## 2.1. Vấn đề thực tế

Tại khoa Cấp cứu, số lượng bệnh nhân có thể lớn và thay đổi liên tục. Việc phân loại bệnh nhân ban đầu thường phụ thuộc nhiều vào đánh giá của nhân viên y tế.

Hệ thống được đề xuất nhằm xây dựng một nguyên mẫu phần mềm hỗ trợ nhân viên y tế trong quá trình tiếp nhận và phân loại bệnh nhân.

Hệ thống sử dụng dữ liệu sinh hiệu và thông tin lâm sàng ban đầu để hỗ trợ dự đoán mức độ khẩn cấp theo thang đo ESI.

Kết quả AI chỉ đóng vai trò hỗ trợ quyết định và không thay thế đánh giá chuyên môn của bác sĩ.

---

# 3. PROJECT OBJECTIVES

## 3.1. Mục tiêu tổng quát

Xây dựng nguyên mẫu ứng dụng Web hỗ trợ phân loại bệnh nhân cấp cứu bằng AI, dự đoán mức độ ESI từ 1 đến 5 dựa trên dữ liệu ban đầu, đồng thời hỗ trợ điều phối hàng đợi, quản lý giường cấp cứu và cảnh báo các trường hợp có mức độ ưu tiên cao.

## 3.2. Mục tiêu AI

- Xây dựng mô hình Machine Learning dự đoán ESI.
- Thử nghiệm nhiều thuật toán.
- So sánh kết quả giữa các mô hình.
- Đánh giá khả năng nhận diện nhóm ESI 1–2.
- Tích hợp mô hình vào hệ thống Web.
- Sử dụng XAI/SHAP để giải thích kết quả.

## 3.3. Mục tiêu điều phối

- Xây dựng hàng đợi bệnh nhân.
- Ưu tiên bệnh nhân dựa trên ESI.
- Kết hợp thời gian chờ vào thuật toán ưu tiên.
- Hạn chế tình trạng bệnh nhân có mức ưu tiên thấp phải chờ quá lâu.
- Quản lý trạng thái giường cấp cứu.

---

# 4. PROJECT SCOPE

## 4.1. In Scope

Các chức năng thuộc phạm vi dự án:

### Authentication

- Đăng nhập.
- Đăng xuất.
- Quản lý phiên đăng nhập.

### Role-Based Access Control

Các vai trò:

- Điều dưỡng.
- Bác sĩ.
- Quản lý khoa.

### Patient Intake

- Tạo ca cấp cứu.
- Nhập thông tin bệnh nhân.
- Nhập tuổi.
- Nhập giới tính.
- Nhập huyết áp.
- Nhập nhịp tim.
- Nhập nhịp thở.
- Nhập SpO2.
- Nhập nhiệt độ.
- Nhập mức độ đau.
- Nhập tình trạng ý thức.
- Nhập tiền sử bệnh.
- Nhập triệu chứng chính.

### AI Triage

- Tiền xử lý dữ liệu.
- Prediction ESI.
- Confidence Score.
- Lưu kết quả prediction.
- Theo dõi phiên bản model.

### XAI

- Tích hợp SHAP.
- Hiển thị các feature quan trọng.
- Giải thích kết quả AI.

### Doctor Review

- Bác sĩ xem ca bệnh.
- Xem kết quả AI.
- Xem XAI.
- Xác nhận ESI.
- Override ESI.
- Nhập lý do override.

### Smart Queue

- Danh sách bệnh nhân chờ.
- Sắp xếp theo ESI.
- Tính thời gian chờ.
- Priority Score.
- Dynamic Priority Queue.

### Bed Management

- Danh sách giường.
- Trạng thái giường.
- Phân bổ giường.
- Giải phóng giường.
- Theo dõi lịch sử sử dụng.

### Dashboard

- Tổng số bệnh nhân.
- Số bệnh nhân theo ESI.
- Hàng đợi.
- Trạng thái giường.
- Cảnh báo ESI 1–2.

### Audit Log

- Đăng nhập.
- Tạo bệnh nhân.
- Prediction.
- Override ESI.
- Phân bổ giường.
- Thay đổi trạng thái.

---

# 5. OUT OF SCOPE

Các chức năng sau không thuộc MVP:

- Chẩn đoán bệnh tự động.
- Kê đơn thuốc.
- Điều trị bệnh nhân.
- Thay thế bác sĩ.
- Kết nối trực tiếp với bệnh viện thật.
- Tích hợp hệ thống HIS/EMR thực tế.
- Thanh toán.
- Quản lý bảo hiểm.
- Telemedicine.
- Theo dõi bệnh nhân ngoài khoa Cấp cứu.
- Thu thập dữ liệu từ thiết bị y tế thật.

---

# 6. USER ROLES

## 6.1. Điều dưỡng

Có quyền:

- Đăng nhập.
- Tạo ca bệnh.
- Nhập thông tin bệnh nhân.
- Nhập sinh hiệu.
- Nhập triệu chứng.
- Gửi dữ liệu cho AI.
- Xem kết quả AI.
- Theo dõi hàng đợi.
- Cập nhật trạng thái bệnh nhân.

Không có quyền:

- Thay đổi kết quả cuối cùng của bác sĩ.
- Quản lý tài khoản hệ thống.
- Thay đổi cấu hình AI.

---

## 6.2. Bác sĩ

Có quyền:

- Xem bệnh nhân.
- Xem sinh hiệu.
- Xem kết quả AI.
- Xem SHAP.
- Xác nhận ESI.
- Override ESI.
- Nhập lý do override.
- Cập nhật trạng thái điều trị.
- Phân bổ giường.

---

## 6.3. Quản lý khoa

Có quyền:

- Xem Dashboard.
- Theo dõi hàng đợi.
- Theo dõi giường.
- Theo dõi thống kê.
- Xem Audit Log.
- Quản lý người dùng trong phạm vi hệ thống.

---

# 7. SYSTEM MODULES

```text
Authentication
      │
      ▼
RBAC
      │
      ├───────────────┐
      ▼               ▼
Patient Intake    User Management
      │
      ▼
AI Triage Engine
      │
      ├── ML Model
      └── XAI / SHAP
      │
      ▼
Doctor Review
      │
      ▼
Dynamic Priority Queue
      │
      ▼
Bed Management
      │
      ▼
Dashboard
      │
      ▼
Audit Log
````

---

# 8. TECHNOLOGY STACK

## 8.1. Frontend

Sử dụng:

* Next.js
* React
* TypeScript
* Tailwind CSS
* shadcn/ui
* React Hook Form
* Zod
* Axios hoặc Fetch API

Mục đích:

* Xây dựng giao diện Web.
* Hiển thị Dashboard.
* Quản lý Form.
* Hiển thị kết quả AI.
* Hiển thị Queue.
* Hiển thị Bed Management.

---

# 9. BACKEND

Sử dụng:

* Python
* FastAPI
* Pydantic
* SQLAlchemy
* Uvicorn
* Pytest

Backend chịu trách nhiệm:

* REST API.
* Authentication.
* RBAC.
* Patient Management.
* Triage.
* AI Prediction.
* XAI.
* Queue.
* Bed Management.
* Notification.
* Audit Log.

---

# 10. DATABASE

## Database

PostgreSQL

## ORM

SQLAlchemy

## Các bảng dự kiến

```text
users
roles
patients
emergency_visits
vital_signs
symptoms
triage_predictions
triage_decisions
queue_entries
beds
bed_assignments
notifications
audit_logs
```

---

# 11. DATABASE RELATIONSHIP SƠ BỘ

```text
User
 │
 ├─────── EmergencyVisit
 │                │
 │                ├──── VitalSigns
 │                ├──── Symptoms
 │                ├──── TriagePrediction
 │                ├──── TriageDecision
 │                └──── QueueEntry
 │
 └─────── AuditLog

EmergencyVisit
       │
       └──── BedAssignment
                    │
                    └──── Bed
```

---

# 12. AI TECHNOLOGY

## Machine Learning

Các mô hình dự kiến:

1. Logistic Regression.
2. Random Forest.
3. XGBoost.
4. LightGBM.
5. CatBoost.

Mô hình tốt nhất sẽ được lựa chọn dựa trên kết quả thực nghiệm.

## XAI

Sử dụng:

```text
SHAP
```

Mục đích:

* Giải thích prediction.
* Xác định feature quan trọng.
* Hỗ trợ bác sĩ hiểu kết quả AI.

---

# 13. AI INPUT FEATURES

Các feature dự kiến:

```text
Age
Gender
Systolic BP
Diastolic BP
Heart Rate
Respiratory Rate
SpO2
Temperature
Pain Score
Mental Status
Medical History
Chief Complaint
```

Có thể điều chỉnh số lượng feature sau khi phân tích Dataset.

---

# 14. AI OUTPUT

Model trả về:

```text
ESI Level
Confidence Score
Model Version
Prediction Time
Feature Importance / SHAP
```

Ví dụ:

```text
ESI Prediction: 2
Confidence: 91.4%

Top Factors:
1. SpO2
2. Heart Rate
3. Respiratory Rate
4. Pain Score
```

---

# 15. AI SAFETY PRINCIPLE

Hệ thống không được trình bày AI như một quyết định y khoa cuối cùng.

Luồng:

```text
Patient Data
     ↓
AI Prediction
     ↓
XAI Explanation
     ↓
Doctor Review
     ↓
Final ESI
```

Bác sĩ luôn có quyền:

```text
Confirm AI Result
        OR
Override AI Result
```

---

# 16. QUEUE ALGORITHM

Hệ thống sử dụng:

```text
ESI Priority
+
Waiting Time
=
Dynamic Priority
```

Mục tiêu:

* Ưu tiên ESI 1–2.
* Không để thời gian chờ tăng vô hạn đối với bệnh nhân ít khẩn cấp.
* Đảm bảo quy tắc an toàn không bị phá vỡ bởi cơ chế bù thời gian.

Các chỉ số nghiên cứu:

* Average Waiting Time.
* Maximum Waiting Time.
* ESI 1–2 Waiting Time.
* Queue Throughput.

---

# 17. GIT / GITHUB SETUP

## Repository

```text
emergency-ai-triage
```

## Branch

```text
main
develop
feature/*
fix/*
refactor/*
docs/*
test/*
```

## Branch examples

```text
feature/authentication
feature/patient-intake
feature/ai-prediction
feature/xai
feature/queue
feature/bed-management
feature/dashboard
```

---

# 18. COMMIT CONVENTION

Sử dụng Conventional Commit.

```text
feat: add patient intake form
feat: add ESI prediction API
feat: add SHAP explanation
fix: fix vital sign validation
fix: fix queue priority
refactor: improve triage service
test: add triage unit tests
docs: update architecture
chore: update dependencies
```

---

# 19. PULL REQUEST RULES

Mỗi Pull Request cần:

* Có tiêu đề rõ ràng.
* Liên kết User Story hoặc Task.
* Mô tả thay đổi.
* Có screenshot nếu thay đổi UI.
* Có test nếu thay đổi logic.
* Không chứa API key.
* Không chứa password.
* Không chứa secret.
* Không chứa code debug.
* Build thành công.
* Không phá vỡ chức năng hiện tại.

---

# 20. SOURCE CODE STRUCTURE

```text
emergency-ai-triage/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── features/
│   ├── hooks/
│   ├── services/
│   ├── types/
│   └── utils/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── repositories/
│   │   └── main.py
│   │
│   └── tests/
│
├── ai/
│   ├── data/
│   ├── notebooks/
│   ├── preprocessing/
│   ├── training/
│   ├── evaluation/
│   └── models/
│
├── database/
│   ├── migrations/
│   └── seed/
│
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── api/
│   └── research/
│
├── docker/
│
├── .env.example
├── .gitignore
├── docker-compose.yml
└── README.md
```

---

# 21. ENVIRONMENT SETUP

## Frontend

Kiểm tra:

```bash
node --version
npm --version
```

Khởi tạo:

```bash
npx create-next-app@latest frontend
```

Kiểm tra:

```bash
npm run dev
```

---

## Backend

Kiểm tra:

```bash
python --version
```

Tạo virtual environment:

```bash
python -m venv .venv
```

Kích hoạt:

### macOS

```bash
source .venv/bin/activate
```

### Windows PowerShell

```powershell
.venv\Scripts\Activate.ps1
```

Cài FastAPI:

```bash
pip install fastapi uvicorn sqlalchemy psycopg2-binary pydantic
```

Chạy:

```bash
uvicorn app.main:app --reload
```

---

# 22. AI ENVIRONMENT

Cài đặt:

```bash
pip install pandas
pip install numpy
pip install scikit-learn
pip install xgboost
pip install lightgbm
pip install catboost
pip install shap
pip install joblib
```

Nếu sử dụng NLP:

```bash
pip install transformers
pip install sentence-transformers
```

---

# 23. DATABASE ENVIRONMENT

Sử dụng PostgreSQL.

Thông tin môi trường được lưu trong:

```text
.env
```

Ví dụ:

```env
DATABASE_URL=
SECRET_KEY=
AI_MODEL_PATH=
```

Không commit `.env` lên GitHub.

Tạo:

```text
.env.example
```

để mô tả các biến cần thiết.

---

# 24. DOCKER

Nếu sử dụng Docker:

```text
Frontend
Backend
PostgreSQL
```

được quản lý bằng:

```text
docker-compose.yml
```

Mục tiêu Sprint 0:

* Docker hoạt động.
* Backend kết nối Database.
* Frontend gọi được Backend.

Không yêu cầu hoàn thiện toàn bộ deployment production.

---

# 25. UI/UX WIREFRAME

Cần thiết kế tối thiểu các màn hình:

## Authentication

* Login.

## Nurse

* Nurse Dashboard.
* Patient Intake.
* Patient Detail.
* Triage Result.

## Doctor

* Doctor Dashboard.
* Patient Queue.
* Patient Detail.
* AI Result.
* XAI Explanation.
* Confirm/Override ESI.

## Manager

* Management Dashboard.
* Queue Monitoring.
* Bed Management.
* Statistics.

---

# 26. DATASET PREPARATION

Sprint 0 cần:

* Xác định nguồn Dataset.
* Kiểm tra quyền sử dụng.
* Xác định cấu trúc Dataset.
* Xác định target ESI.
* Xác định các feature cần sử dụng.
* Xác định missing values.
* Kiểm tra class imbalance.
* Xác định phương pháp preprocessing.

Chưa yêu cầu:

* Model production.
* Model đạt Accuracy cụ thể.
* AI được sử dụng trong môi trường thực tế.

---

# 27. PRODUCT BACKLOG INITIALIZATION

Các Epic ban đầu:

```text
EPIC 01 – Authentication & RBAC
EPIC 02 – Patient Intake
EPIC 03 – AI Triage
EPIC 04 – XAI
EPIC 05 – Doctor Review
EPIC 06 – Smart Queue
EPIC 07 – Bed Management
EPIC 08 – Dashboard
EPIC 09 – Notification
EPIC 10 – Testing
EPIC 11 – Evaluation
EPIC 12 – Deployment & Documentation
```

---

# 28. SPRINT 1 PREPARATION

Cuối Sprint 0 cần chuẩn bị các User Story cho Sprint 1:

```text
US-01 Login
US-02 Logout
US-03 RBAC
US-04 Create Patient
US-05 Enter Patient Information
US-06 Enter Vital Signs
US-07 Enter Symptoms
US-08 Validate Patient Data
US-09 Save Emergency Visit
US-10 View Patient List
```

Sprint 1 sẽ tập trung vào:

```text
Authentication
+
RBAC
+
Patient Intake
+
Database
```

---

# 29. SPRINT 0 DELIVERABLES

Sau Sprint 0, nhóm phải có:

| STT | Deliverable                 | Trạng thái |
| --: | --------------------------- | ---------- |
|   1 | Project Scope               | [ ]        |
|   2 | Project Vision              | [ ]        |
|   3 | Functional Requirements     | [ ]        |
|   4 | Non-functional Requirements | [ ]        |
|   5 | User Stories                | [ ]        |
|   6 | Product Backlog             | [ ]        |
|   7 | Working Agreement           | [ ]        |
|   8 | Definition of Done          | [ ]        |
|   9 | System Architecture         | [ ]        |
|  10 | ERD                         | [ ]        |
|  11 | UI/UX Wireframe             | [ ]        |
|  12 | GitHub Repository           | [ ]        |
|  13 | Git Branch Strategy         | [ ]        |
|  14 | Frontend Setup              | [ ]        |
|  15 | Backend Setup               | [ ]        |
|  16 | PostgreSQL Setup            | [ ]        |
|  17 | AI Environment Setup        | [ ]        |
|  18 | Dataset Plan                | [ ]        |
|  19 | Source Code Structure       | [ ]        |
|  20 | Sprint 1 Backlog            | [ ]        |

---

# 30. DEFINITION OF DONE – SPRINT 0

Sprint 0 chỉ được xem là hoàn thành khi:

* [ ] Phạm vi dự án được nhóm thống nhất.
* [ ] Mục tiêu dự án được xác định.
* [ ] Các vai trò người dùng được xác định.
* [ ] Product Backlog phiên bản đầu tiên hoàn thành.
* [ ] User Story được tạo.
* [ ] Working Agreement hoàn thành.
* [ ] Definition of Done hoàn thành.
* [ ] Kiến trúc hệ thống được thiết kế.
* [ ] ERD được thiết kế.
* [ ] Wireframe chính được thiết kế.
* [ ] GitHub Repository hoạt động.
* [ ] Branch Strategy được thống nhất.
* [ ] Frontend chạy thành công.
* [ ] Backend chạy thành công.
* [ ] Backend kết nối được Database.
* [ ] AI Environment được thiết lập.
* [ ] Dataset được xác định.
* [ ] Cấu trúc Source Code được thống nhất.
* [ ] Sprint 1 Backlog được chuẩn bị.
* [ ] Không còn blocker liên quan đến môi trường phát triển.

---

# 31. SPRINT 0 ACCEPTANCE CRITERIA

Sprint 0 đạt yêu cầu nếu:

### Requirement

* Phạm vi hệ thống rõ ràng.
* Không còn chức năng quan trọng chưa xác định.

### Design

* Có System Architecture.
* Có ERD.
* Có UI Wireframe.

### Development Environment

* Frontend chạy được.
* Backend chạy được.
* Database chạy được.
* Backend kết nối Database thành công.

### AI

* Dataset được xác định.
* Feature được xác định.
* Target ESI được xác định.
* Model candidates được xác định.
* Evaluation metrics được xác định.

### Project Management

* Product Backlog hoàn thành.
* Working Agreement hoàn thành.
* Definition of Done hoàn thành.
* Git workflow được thống nhất.

---

# 32. SPRINT 0 SUMMARY

Sprint 0 không tập trung xây dựng các chức năng nghiệp vụ hoàn chỉnh.

Sprint 0 tập trung vào:

```text
REQUIREMENT
     ↓
USER STORY
     ↓
PRODUCT BACKLOG
     ↓
ARCHITECTURE
     ↓
DATABASE
     ↓
UI/UX
     ↓
ENVIRONMENT SETUP
     ↓
GIT/GITHUB
     ↓
AI DATASET PLAN
     ↓
SPRINT 1 READY
```

## Kết quả cuối cùng

Sau Sprint 0, nhóm phải đạt trạng thái:

> **"Ready to Develop"**

Tức là nhóm đã biết:

* Làm cái gì.
* Vì sao làm.
* Ai sử dụng.
* Làm bằng công nghệ gì.
* Database như thế nào.
* AI cần dữ liệu gì.
* Source code đặt ở đâu.
* Làm việc theo quy tắc nào.
* Sprint 1 sẽ làm những chức năng gì.

---

# 33. SPRINT 0 CHECKLIST

```text
[ ] Scope
[ ] Vision
[ ] Requirements
[ ] User Stories
[ ] Product Backlog
[ ] Working Agreement
[ ] Definition of Done
[ ] Architecture
[ ] ERD
[ ] UI/UX
[ ] GitHub
[ ] Git Branch
[ ] Frontend
[ ] Backend
[ ] PostgreSQL
[ ] AI Environment
[ ] Dataset
[ ] Source Structure
[ ] Sprint 1 Backlog
[ ] Sprint 0 Review
[ ] Sprint 0 Retrospective
```

**Sprint 0 Status: READY FOR SPRINT 1**

```
```
