"""Pydantic schemas cho chức năng AI ESI Prediction.

Module này định nghĩa request/response schemas cho endpoint dự đoán ESI
bằng AI. Tách biệt với schemas CRUD hiện có trong ``emergency.py``.
"""

from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


# ---------------------------------------------------------------------------
# Input schemas — Dữ liệu đầu vào cho AI model
# ---------------------------------------------------------------------------

class VitalSignsSnapshot(BaseModel):
    """Bản ghi 6 chỉ số sinh hiệu bắt buộc cho inference.

    Tất cả các trường đều bắt buộc (không nullable) vì endpoint chỉ được
    gọi khi assessment đã đạt ``ready_for_inference = true``.

    Lưu ý: ``pain_score`` nằm trên ``TriageAssessment``, không nằm trong
    ``vital_signs`` theo schema 18-table. Nếu tương lai model cần
    ``pain_score``, nó sẽ được thêm vào ``EsiPredictionInput`` trực tiếp
    (không phải ở đây).
    """

    temperature_c: Decimal = Field(
        ge=Decimal("20"), le=Decimal("50"),
        description="Nhiệt độ cơ thể (°C)",
        examples=[Decimal("37.2")],
    )
    heart_rate_bpm: int = Field(
        ge=0, le=350,
        description="Nhịp tim (lần/phút)",
        examples=[112],
    )
    respiratory_rate_bpm: int = Field(
        ge=0, le=120,
        description="Nhịp thở (lần/phút)",
        examples=[24],
    )
    spo2_percent: Decimal = Field(
        ge=Decimal("0"), le=Decimal("100"),
        description="Độ bão hòa oxy trong máu (%)",
        examples=[Decimal("94.0")],
    )
    systolic_bp_mmhg: int = Field(
        ge=0, le=350,
        description="Huyết áp tâm thu (mmHg)",
        examples=[108],
    )
    diastolic_bp_mmhg: int = Field(
        ge=0, le=250,
        description="Huyết áp tâm trương (mmHg)",
        examples=[70],
    )

    @model_validator(mode="after")
    def validate_blood_pressure(self) -> "VitalSignsSnapshot":
        if self.systolic_bp_mmhg < self.diastolic_bp_mmhg:
            raise ValueError(
                "Huyết áp tâm thu phải lớn hơn hoặc bằng huyết áp tâm trương"
            )
        return self


class PatientDemographics(BaseModel):
    """Thông tin nhân khẩu học bệnh nhân cho AI inference.

    ``biological_sex`` chỉ chấp nhận ``"male"`` hoặc ``"female"`` vì model
    AI huấn luyện trên binary encoding. Bệnh nhân với giới tính ``"other"``
    hoặc ``"unknown"`` trong DB sẽ được server từ chối (trả lỗi
    ``PATIENT_DATA_INCOMPLETE``) vì model không hỗ trợ encoding cho các
    giá trị này. Hành vi này có thể thay đổi khi model được cập nhật.
    """

    age: int = Field(
        ge=0, le=120,
        description="Tuổi bệnh nhân (tính từ date_of_birth hoặc lấy trực tiếp)",
        examples=[45],
    )
    biological_sex: Literal["male", "female"] = Field(
        description=(
            "Giới tính sinh học. Chỉ chấp nhận 'male'/'female'. "
            "Bệnh nhân 'other'/'unknown' sẽ trả lỗi PATIENT_DATA_INCOMPLETE."
        ),
        examples=["male"],
    )


class EsiPredictionInput(BaseModel):
    """Toàn bộ dữ liệu đầu vào cần gửi cho AI model.

    Schema này được server tự động tổng hợp từ ``TriageAssessment``,
    ``VitalSign`` và ``Patient``. Client **không** gửi trực tiếp schema này —
    nó nằm trong response dưới trường ``input_snapshot`` để đảm bảo tính
    truy vết (auditability).
    """

    assessment_id: UUID = Field(
        description="ID của triage assessment được dùng làm đầu vào",
    )
    chief_complaint: str = Field(
        min_length=1,
        description="Lý do đến khám chính ban đầu (raw text)",
        examples=["Đau ngực dữ dội, khó thở"],
    )
    processed_symptoms: list[str] = Field(
        default_factory=list,
        description="Danh sách các triệu chứng / từ khóa đã được NLP pipeline trích xuất từ chief_complaint",
        examples=[["chest_pain", "shortness_of_breath", "severity_high"]],
    )
    patient_demographics: PatientDemographics
    vital_signs: VitalSignsSnapshot


# ---------------------------------------------------------------------------
# Output schemas — Kết quả trả về từ AI model
# ---------------------------------------------------------------------------

class ShapFeatureContribution(BaseModel):
    """Mức đóng góp SHAP của một feature vào quyết định dự đoán.

    - ``shap_value > 0``: Feature đẩy ESI về mức **nghiêm trọng hơn** (ESI thấp hơn).
    - ``shap_value < 0``: Feature đẩy ESI về mức **ít nghiêm trọng hơn** (ESI cao hơn).
    """

    feature_name: str = Field(
        description="Tên feature (ví dụ: 'heart_rate_bpm', 'spo2_percent')",
        examples=["spo2_percent"],
    )
    feature_value: Decimal | str = Field(
        description=(
            "Giá trị thực tế của feature trong lần đánh giá này. "
            "Decimal cho số (ví dụ vital signs), str cho text (ví dụ chief_complaint)."
        ),
        examples=[Decimal("94.0")],
    )
    shap_value: Decimal = Field(
        description="Giá trị SHAP — mức ảnh hưởng lên dự đoán",
        examples=[Decimal("-0.22")],
    )


class EsiClassProbabilities(BaseModel):
    """Xác suất dự đoán cho từng mức ESI (1–5).

    Tổng 5 giá trị phải xấp xỉ 1.0 (sai số cho phép ±0.05 do làm tròn
    floating-point từ ML framework).
    """

    esi_1: Decimal = Field(ge=0, le=1, description="Xác suất ESI-1 (Hồi sức)", examples=[Decimal("0.05")])
    esi_2: Decimal = Field(ge=0, le=1, description="Xác suất ESI-2 (Cấp cứu)", examples=[Decimal("0.70")])
    esi_3: Decimal = Field(ge=0, le=1, description="Xác suất ESI-3 (Khẩn cấp)", examples=[Decimal("0.15")])
    esi_4: Decimal = Field(ge=0, le=1, description="Xác suất ESI-4 (Ít khẩn cấp)", examples=[Decimal("0.08")])
    esi_5: Decimal = Field(ge=0, le=1, description="Xác suất ESI-5 (Không khẩn cấp)", examples=[Decimal("0.02")])

    @model_validator(mode="after")
    def validate_probabilities_sum(self) -> "EsiClassProbabilities":
        total = self.esi_1 + self.esi_2 + self.esi_3 + self.esi_4 + self.esi_5
        if not (Decimal("0.95") <= total <= Decimal("1.05")):
            raise ValueError(
                f"Tổng xác suất các mức ESI phải xấp xỉ 1.0, nhận được {total}"
            )
        return self


class XaiExplanation(BaseModel):
    """Giải thích AI (Explainable AI) cho kết quả dự đoán.

    Bao gồm SHAP values chi tiết và danh sách top yếu tố ảnh hưởng
    được sắp xếp theo mức độ đóng góp (|shap_value| giảm dần).
    """

    shap_values: dict[str, Decimal] = Field(
        description=(
            "SHAP value cho từng feature. Key là tên feature, value là "
            "giá trị SHAP. Dương = đẩy ESI về mức nghiêm trọng hơn."
        ),
        examples=[{
            "heart_rate_bpm": Decimal("0.35"),
            "spo2_percent": Decimal("-0.22"),
            "systolic_bp_mmhg": Decimal("0.18"),
            "respiratory_rate_bpm": Decimal("0.12"),
            "temperature_c": Decimal("-0.05"),
            "diastolic_bp_mmhg": Decimal("0.03"),
            "chief_complaint": Decimal("0.28"),
            "age": Decimal("0.10"),
            "biological_sex": Decimal("-0.02"),
        }],
    )
    top_contributing_factors: list[ShapFeatureContribution] = Field(
        max_length=9,
        description=(
            "Top features ảnh hưởng nhất đến kết quả, "
            "sắp xếp theo |shap_value| giảm dần. "
            "Tối đa 9 features (bằng số input features)."
        ),
    )
    base_value: Decimal = Field(
        description=(
            "Giá trị cơ sở (base value) SHAP của model — giá trị dự đoán "
            "trung bình trên toàn bộ tập huấn luyện, trước khi áp dụng "
            "đóng góp của từng feature. Ví dụ: base_value=3.0 nghĩa là "
            "model mặc định dự đoán ESI-3 khi chưa có thông tin cụ thể."
        ),
        examples=[Decimal("3.0")],
    )


# ---------------------------------------------------------------------------
# Response schema — Kết quả trả về cho client
# ---------------------------------------------------------------------------

class EsiPredictionResponse(BaseModel):
    """Response chính cho endpoint AI ESI Prediction.

    Chứa kết quả dự đoán ESI, độ tin cậy, phân bố xác suất cho 5 mức ESI,
    giải thích XAI (SHAP), và bản ghi dữ liệu đầu vào (input snapshot)
    để đảm bảo tính truy vết.

    Lưu ý: Không có trường ``status`` vì endpoint hoạt động synchronous.
    Khi thành công luôn trả 201; khi lỗi trả HTTP error tương ứng
    (401/403/404/409/422/500/503). Trạng thái ``status`` được lưu riêng
    trong bảng ``ai_predictions`` ở DB (mapping: 201 → 'completed').
    """

    model_config = ConfigDict(from_attributes=True)

    # --- Metadata ---
    prediction_id: UUID = Field(
        description="ID duy nhất của kết quả dự đoán",
    )
    assessment_id: UUID = Field(
        description="ID của triage assessment được dùng làm đầu vào",
    )
    model_version_id: UUID = Field(
        description="ID phiên bản model AI đã thực hiện dự đoán",
    )
    model_version: str = Field(
        description=(
            "Tên phiên bản model dạng đọc được, được ghép từ "
            "model_versions.model_name + '-' + model_versions.version "
            "(ví dụ: 'esi-xgboost-v2.1.0')"
        ),
        examples=["esi-xgboost-v2.1.0"],
    )

    # --- Kết quả dự đoán ---
    predicted_esi: int = Field(
        ge=1, le=5,
        description="Mức ESI được AI dự đoán (1=Hồi sức, 5=Không khẩn cấp)",
        examples=[2],
    )
    confidence: Decimal = Field(
        ge=0, le=1,
        description=(
            "Độ tin cậy của dự đoán (0.0 – 1.0). Bằng xác suất cao nhất "
            "trong class_probabilities (ví dụ: max(esi_1..esi_5))."
        ),
        examples=[Decimal("0.70")],
    )
    class_probabilities: EsiClassProbabilities = Field(
        description="Xác suất cho từng mức ESI (1–5)",
    )

    # --- Giải thích AI (XAI) ---
    xai_explanation: XaiExplanation = Field(
        description="Giải thích chi tiết lý do AI đưa ra quyết định (SHAP)",
    )

    # --- Truy vết ---
    input_snapshot: EsiPredictionInput = Field(
        description=(
            "Bản ghi đầy đủ dữ liệu đầu vào đã dùng cho lần dự đoán này. "
            "Đảm bảo tính truy vết và audit."
        ),
    )
    latency_ms: int = Field(
        ge=0,
        description=(
            "Thời gian inference thuần túy (mili giây), "
            "không bao gồm thời gian truy vấn DB hay network."
        ),
        examples=[45],
    )
    predicted_at: datetime = Field(
        description="Thời điểm hoàn thành dự đoán (UTC, server-side timestamp)",
    )


# ---------------------------------------------------------------------------
# Error response schemas
# ---------------------------------------------------------------------------

class PredictionErrorDetail(BaseModel):
    """Chi tiết lỗi khi dự đoán thất bại."""

    code: str = Field(
        description="Mã lỗi dạng UPPER_SNAKE_CASE",
        examples=["ASSESSMENT_NOT_READY"],
    )
    message: str = Field(
        description="Mô tả lỗi dễ hiểu bằng tiếng Việt",
        examples=["Dữ liệu sinh hiệu chưa đầy đủ để chạy AI dự đoán"],
    )
    details: list[dict[str, str]] = Field(
        default_factory=list,
        description="Danh sách chi tiết lỗi từng trường (nếu có)",
    )


class PredictionErrorResponse(BaseModel):
    """Response khi endpoint trả về lỗi."""

    success: Literal[False] = False
    error: PredictionErrorDetail
