# 📊 Flowchart UI - Hệ thống TriageFlow (AI-Powered Emergency Triage)

Tài liệu mô tả chi tiết **Sơ đồ Luồng Giao diện Người dùng (UI Flowchart)** cho hệ thống **TriageFlow** – Hệ thống phân loại bệnh nhân cấp cứu và điều phối luồng bệnh nhân Khoa Cấp cứu (ED) tích hợp AI (ESI 1–5).

---

## 📌 1. Tổng quan Kiến trúc Luồng UI (Overall UI Flow)

```mermaid
flowchart TD
    Start([🚀 Người dùng truy cập hệ thống]) --> AuthCheck{Đã đăng nhập?}
    
    AuthCheck -- Chưa --> LandingPage["🏠 Landing Page (/) <br/>- Giới thiệu TriageFlow ED<br/>- Các tính năng chính<br/>- CTA Đăng nhập"]
    LandingPage --> LoginPage["🔐 Login Page (/login)<br/>- Form Email/Password<br/>- 4 Demo Accounts (Nurse, Doctor, Manager, Admin)"]
    
    AuthCheck -- Đã có Session --> MiddlewareGuard{"Middleware Guard<br/>(triage_session cookie)"}
    LoginPage -- "Đăng nhập thành công" --> MiddlewareGuard
    
    MiddlewareGuard -- "Role = nurse" --> NurseUI["🩺 Nurse Workspace (/nurse)<br/>- Form Tiếp nhận & Sinh hiệu<br/>- AI Triage gợi ý ESI<br/>- Gán giường G01-G20<br/>- Patient Care Panel"]
    MiddlewareGuard -- "Role = doctor" --> DoctorUI["👨‍⚕️ Doctor Workspace (/doctor)<br/>- Hàng đợi ED (Priority Queue)<br/>- Xem XAI / SHAP Features<br/>- Xác nhận / Override ESI 1-5<br/>- Bed Map & Disposition"]
    MiddlewareGuard -- "Role = manager" --> ManagerUI["📊 Manager Workspace (/manager)<br/>- KPI Ca trực (Chờ, Giường)<br/>- Biểu đồ phân bố ESI 1-5<br/>- Sơ đồ Giường ED (Interactive)<br/>- Quản lý Queue ED"]
    MiddlewareGuard -- "Role = admin" --> AdminUI["🛡️ Admin Workspace (/admin)<br/>- Quản lý Nhân sự ED<br/>- Chuyển đổi linh hoạt 4 Roles<br/>- Giám sát toàn bộ bệnh nhân ED<br/>- Full Patient Care Panel"]
    
    NurseUI <--> ExitED["🚪 Rời ED / Disposition<br/>- Xuất viện / Nhập viện / Chuyển viện..."]
    DoctorUI <--> ExitED
    ManagerUI <--> ExitED
    AdminUI <--> ExitED
```

---

## 🔐 2. Luồng Đăng nhập & Phân quyền (Auth & RBAC Middleware Flow)

```mermaid
flowchart LR
    subgraph Client ["Client Browser"]
        A[Truy cập URL] --> B{Có Cookie triage_session?}
        B -- Có --> C[Gửi Request kèm Cookie]
        B -- Không --> D[Redirect về /login]
    end

    subgraph Middleware ["Next.js Middleware (middleware.ts)"]
        C --> E{Decode Cookie}
        E -- Hợp lệ --> F{Khớp Role Route?}
        E -- Không hợp lệ --> D
        
        F -- Khớp Role --> G[Cho phép truy cập Route]
        F -- "Role = Admin" --> G
        F -- Sai Role --> H["Redirect về Home của Role (ROLE_HOME)"]
    end
```

---

## 🏥 3. Luồng Giao diện Chi tiết Theo Màn hình (Role Dashboards)

### 3.1. Nurse Workspace (`/nurse`) – Tiếp nhận & Phân loại Ban đầu

```mermaid
flowchart TD
    NurseStart([🩺 Điều dưỡng vào /nurse]) --> ViewNursePage

    subgraph NurseUI ["Giao diện Điều dưỡng"]
        ViewNursePage --> FormIntake["1️⃣ Form Tiếp nhận (Intake)"]
        FormIntake --> InputBasic["- Họ tên, Tuổi, Giới tính, Thời gian đến<br/>- Lý do đến khám (Chief Complaint)"]
        InputBasic --> InputVitals["- Sinh hiệu: HR, RR, SpO2, SBP/DBP, Temp"]
        
        InputVitals --> SubmitAI["Nút 'Gửi triage AI'"]
        SubmitAI --> AIProcess["🤖 AI Engine tính ESI gợi ý (1-5) & Độ tin cậy (%)"]
        AIProcess --> DisplayResult["Hiển thị ESI Badge + Recommendation Card"]

        ViewNursePage --> PatientPanel["2️⃣ Patient Care Panel"]
        PatientPanel --> SelectPatient["Chọn Bệnh nhân trong ca"]
        SelectPatient --> AssignBed["Nhập/Chọn Giường ED (G01 - G20)"]
        AssignBed --> SaveBed["Lưu Giường / Giải phóng Giường"]
        SelectPatient --> QuickESI["Cập nhật ESI nhanh (1-5)"]
        SelectPatient --> QuickExit["Kết thúc cấp cứu & Rời ED"]
    end
```

---

### 3.2. Doctor Workspace (`/doctor`) – Hàng đợi & Xác nhận ESI (XAI)

```mermaid
flowchart TD
    DoctorStart([👨‍⚕️ Bác sĩ vào /doctor]) --> ViewDoctorPage

    subgraph DoctorUI ["Giao diện Bác sĩ"]
        ViewDoctorPage --> BedMapComp["1️⃣ Sơ đồ Giường ED (BedMap G01-G20)"]
        ViewDoctorPage --> EDQueue["2️⃣ Hàng đợi Cấp cứu (Emergency Queue)"]
        
        EDQueue --> SortRule["Tự động sắp xếp: ESI thấp trước (Ưu tiên cao) + Thời gian chờ lâu"]
        EDQueue --> SelectPatientQueue["Click chọn Bệnh nhân trong Queue"]
        
        SelectPatientQueue --> PatientDetail["3️⃣ Khung Chi tiết Bệnh nhân"]
        PatientDetail --> ShowVitals["- Hiển thị Sinh hiệu (HR, SpO2, BP)"]
        PatientDetail --> ShowAIRec["- AI Gợi ý ESI + Confidence %"]
        PatientDetail --> ShowSHAP["- XAI (SHAP Features): Mức độ ảnh hưởng từng sinh hiệu"]
        
        PatientDetail --> DoctorAction{"Quyết định Lâm sàng"}
        DoctorAction -- "Đồng ý AI" --> ConfirmAI["Nút 'Xác nhận ESI AI'"]
        DoctorAction -- "Override ESI" --> SelectNewESI["Chọn ESI mới (1-5) -> Click 'Xác nhận ESI'"]
        DoctorAction -- "Đặt lại" --> ResetAI["Nút 'Đặt lại theo AI'"]
        
        ConfirmAI --> UpdateState["Cập nhật Confirmed ESI & Thông báo Toast/Card"]
        SelectNewESI --> UpdateState
        ResetAI --> UpdateState
    end
```

---

### 3.3. Manager Workspace (`/manager`) – Giám sát & Điều phối Ca trực

```mermaid
flowchart TD
    ManagerStart([📊 Quản lý Khoa vào /manager]) --> ViewManagerPage

    subgraph ManagerUI ["Giao diện Quản lý Khoa Cấp cứu"]
        ViewManagerPage --> KPIBar["1️⃣ Thanh Chỉ số KPI Ca trực"]
        KPIBar --> KPI1["- Số BN chờ review"]
        KPIBar --> KPI2["- Thời gian chờ trung bình (phút)"]
        KPIBar --> KPI3["- Số giường ED trống / đang dùng"]
        
        ViewManagerPage --> BedMapManager["2️⃣ Sơ đồ Giường ED Tương tác (Interactive BedMap)"]
        ViewManagerPage --> ESIDistribution["3️⃣ Biểu đồ Phân bố ESI Ca hiện tại (Thang ESI 1-5)"]
        ViewManagerPage --> ActivePatientsList["4️⃣ Danh sách BN đang trong ED & Hàng đợi"]
        ViewManagerPage --> CarePanelManager["5️⃣ Patient Care Panel (Điều phối & Disposition)"]
    end
```

---

### 3.4. Admin Workspace (`/admin`) – Quản trị Hệ thống & Nhân sự ED

```mermaid
flowchart TD
    AdminStart([🛡️ Admin vào /admin]) --> ViewAdminPage

    subgraph AdminUI ["Giao diện Admin Khoa Cấp cứu"]
        ViewAdminPage --> StatAdmin["1️⃣ Stats Tổng quan ED (Nhân sự, BN trong ED, Rời ED, Giường)"]
        ViewAdminPage --> SwitchWorkspace["2️⃣ Quick Links Chuyển sang Workspaces (Nurse, Doctor, Manager)"]
        
        ViewAdminPage --> StaffMgmt["3️⃣ Quản lý Nhân sự ED"]
        StaffMgmt --> FilterStaff["Lọc Nhân sự theo Role (Nurse, Doctor, Manager, All)"]
        StaffMgmt --> StaffList["Hiển thị Danh sách Tên, Email, Phân quyền"]
        
        ViewAdminPage --> MonitorPatients["4️⃣ Giám sát Bệnh nhân trong ED theo ESI"]
        ViewAdminPage --> FullCarePanel["5️⃣ Toàn quyền Patient Care Panel & Bed Map"]
    end
```

---

## 🔄 4. Vòng đời Bệnh nhân & Giường ED (Patient & Bed Lifecycle)

```mermaid
flowchart TD
    subgraph PatientLifecycle ["Vòng đời Bệnh nhân trong ED"]
        P1[1. BN Đến ED] --> P2[2. Intake & AI Triage]
        P2 --> P3["3. Đưa vào Queue (Awaiting Review)"]
        P3 --> P4["4. Bác sĩ Khám & Xác nhận ESI (Confirmed)"]
        P4 --> P5["5. Điều phối Giường ED (In Treatment)"]
        P5 --> P6["6. Chọn Disposition (Rời ED)"]
        P6 --> P7["7. Kết thúc Lần Cấp cứu (Completed)"]
    end

    subgraph BedLifecycle ["Trạng thái Giường ED (G01 - G20)"]
        B1[⚪ Trắng: Available / Trống] <-->|Gán giường cho BN| B2[🔴 Đỏ: Occupied / Có BN]
        B2 <-->|Giải phóng giường / Disposition| B1
    end

    P5 -.->|Liên kết| B2
    P6 -.->|Tự động giải phóng| B1
```

---

## 🚪 5. Các Trạng thái Rời ED (Disposition Options)

Bảng chi tiết các phương án kết thúc lần cấp cứu tại Khoa Cấp cứu:

| Mã Disposition | Tên hiển thị UI | Mô tả & Hành động | Tác động Giường ED |
| :--- | :--- | :--- | :--- |
| `discharged_home` | **Xuất viện (về nhà)** | Bệnh nhân điều trị xong, đủ điều kiện về nhà. | Tự động giải phóng giường ED |
| `admitted` | **Nhập viện nội trú** | Chuyển bệnh nhân lên khoa nội trú / ICU. | Tự động giải phóng giường ED |
| `transferred` | **Chuyển viện** | Chuyển bệnh nhân sang bệnh viện tuyến khác. | Tự động giải phóng giường ED |
| `left_ama` | **Tự ý bỏ về** | Bệnh nhân tự ý rời viện trước khi hoàn tất. | Tự động giải phóng giường ED |
| `deceased` | **Tử vong** | Ghi nhận tử vong tại ED. | Tự động giải phóng giường ED |

---

## 📱 6. Tối ưu Giao diện Mobile & Tablet (Responsive Layout)

- **Viewport & Touch**: Hỗ trợ safe-area (iOS Notch), nút bấm tối thiểu **44px** với `touch-manipulation`.
- **Header & Navigation**: Header tự động co gọn trên màn hình nhỏ, ẩn bớt text phụ, hiển thị nút Logout biểu tượng.
- **Sơ đồ Giường (BedMap)**: Tự động xếp 4 cột trên Smartphone và 10 cột trên Desktop.
- **Biểu đồ & Panel**: Chuyển từ bố cục dạng lưới 2-3 cột (`grid-cols-2`, `grid-cols-3`) sang bố cục dọc (`flex-col`) khi hiển thị trên màn hình nhỏ dưới `640px` (sm).

---

> 💡 **Ghi chú**: Mọi thao tác đổi ESI, gán/giải phóng giường, hoàn tất cấp cứu được đồng bộ tức thì vào **Local Storage** (`triageflow_ed_v3`) và hiển thị trên giao diện của cả 4 vai trò.
