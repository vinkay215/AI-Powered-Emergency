"""On-premises OCR and conservative parsing for Vietnamese identity/insurance cards."""

from datetime import date
from html import unescape
from io import BytesIO
from pathlib import Path
import re
import shutil
import unicodedata
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
from app.core.config import ROOT, settings

MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_IMAGE_PIXELS = 20_000_000
DATE_PATTERN = re.compile(r"(?<!\d)(\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{4}[./-]\d{1,2}[./-]\d{1,2})(?!\d)")


def _fold(value: str) -> str:
    value = unicodedata.normalize("NFD", value.casefold())
    return "".join(char for char in value if unicodedata.category(char) != "Mn")


def _date(value: str | None) -> str | None:
    if not value:
        return None
    parts = re.split(r"[./-]", value)
    try:
        if len(parts[0]) == 4:
            parsed = date(int(parts[0]), int(parts[1]), int(parts[2]))
        else:
            parsed = date(int(parts[2]), int(parts[1]), int(parts[0]))
        return parsed.isoformat()
    except (ValueError, IndexError):
        return None


def _read_image(data: bytes):
    if not data or len(data) > MAX_IMAGE_BYTES:
        raise ValueError("IMAGE_SIZE_INVALID")
    try:
        image = Image.open(BytesIO(data))
        if image.format not in {"JPEG", "PNG", "WEBP"}:
            raise ValueError("IMAGE_FORMAT_INVALID")
        if image.width * image.height > MAX_IMAGE_PIXELS:
            raise ValueError("IMAGE_DIMENSIONS_INVALID")
        image.load()
        return ImageOps.exif_transpose(image).convert("RGB")
    except (OSError, Image.DecompressionBombError):
        raise ValueError("IMAGE_INVALID") from None


def _ocr_one(image: Image.Image) -> tuple[str, float, list[str]]:
    import pytesseract
    from pytesseract import Output
    import zxingcpp

    if not shutil.which(pytesseract.pytesseract.tesseract_cmd):
        for candidate in (
            Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe"),
            Path(r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe"),
        ):
            if candidate.is_file():
                pytesseract.pytesseract.tesseract_cmd = str(candidate)
                break

    prepared = ImageOps.autocontrast(image.convert("L"))
    prepared = ImageEnhance.Contrast(prepared).enhance(1.25)
    if prepared.width < 1200:
        ratio = min(2.0, 1200 / prepared.width)
        prepared = prepared.resize((int(prepared.width * ratio), int(prepared.height * ratio)))
    texts = []
    candidate_texts, best_confidence = [], 0.0
    rotations = [0]
    try:
        orientation = pytesseract.image_to_osd(prepared, output_type=Output.DICT, timeout=4)
        rotate = int(orientation.get("rotate", 0)) % 360
        if rotate in (90, 180, 270):
            rotations = [rotate]
    except Exception:
        # Short cards often do not have enough text for Tesseract's OSD.
        pass
    for angle in rotations:
        candidate = prepared.rotate(angle, expand=True) if angle else prepared
        sharpened = candidate.filter(ImageFilter.UnsharpMask(radius=2, percent=140, threshold=3))
        for variant in (sharpened, candidate):
            # Sparse-text mode preserves separate label/value rows; block mode helps IDs.
            for psm in (11, 6):
                try:
                    config = f"--oem 1 --psm {psm}"
                    if settings.tesseract_tessdata_dir:
                        data_dir = Path(settings.tesseract_tessdata_dir)
                        if not data_dir.is_absolute():
                            data_dir = ROOT / data_dir
                        config += f" --tessdata-dir {data_dir}"
                    result = pytesseract.image_to_data(
                        variant, lang="vie+eng", config=config, output_type=Output.DICT, timeout=8
                    )
                except pytesseract.TesseractNotFoundError:
                    raise RuntimeError("OCR_ENGINE_UNAVAILABLE") from None
                except pytesseract.TesseractError as error:
                    if "Failed loading language" in str(error):
                        raise RuntimeError("OCR_VIETNAMESE_MODEL_UNAVAILABLE") from None
                    raise RuntimeError("OCR_PROCESSING_FAILED") from None
                except RuntimeError:
                    raise RuntimeError("OCR_TIMEOUT") from None
                grouped = {}
                current_confidences = []
                for index, (word, confidence) in enumerate(zip(result.get("text", []), result.get("conf", []))):
                    word = word.strip()
                    try:
                        confidence = float(confidence)
                    except (TypeError, ValueError):
                        confidence = -1
                    if word:
                        key = tuple(
                            result.get(name, [0] * len(result.get("text", [])))[index]
                            for name in ("page_num", "block_num", "par_num", "line_num")
                        )
                        grouped.setdefault(key, []).append(word)
                        if confidence >= 0:
                            current_confidences.append(confidence)
                text = "\n".join(" ".join(words) for words in grouped.values())
                mean = sum(current_confidences) / len(current_confidences) if current_confidences else 0.0
                if text:
                    candidate_texts.append(text)
                best_confidence = max(best_confidence, mean)
        try:
            barcodes = zxingcpp.read_barcodes(candidate)
            for barcode in barcodes:
                if barcode.text:
                    texts.append(unescape(barcode.text))
        except Exception:
            # QR decode can fail for blurry photos; OCR fields remain available.
            pass
    return "\n".join(candidate_texts), best_confidence, texts


def _label_values(lines: list[str], labels: tuple[str, ...]) -> list[str]:
    folded_labels = tuple(_fold(label) for label in labels)
    values = []
    for index, line in enumerate(lines):
        normalized = _fold(line)
        for label in folded_labels:
            if label in normalized:
                original_after = line.split(":", 1)[1] if ":" in line else line[normalized.find(label) + len(label) :]
                original_after = re.sub(r"^[\s:;.-]+", "", original_after).strip()
                if original_after:
                    values.append(original_after[:500])
                for next_line in lines[index + 1 : index + 3]:
                    if next_line.strip() and not re.match(r"^[\s:;.-]*$", next_line):
                        values.append(next_line.strip()[:500])
                        break
    return list(dict.fromkeys(values))


def _label_value(lines: list[str], labels: tuple[str, ...]) -> str | None:
    return next(iter(_label_values(lines, labels)), None)


def _valid_name(value: str) -> bool:
    value = re.sub(r"\s+", " ", value).strip(" :.-")
    words = value.split()
    return (
        len(words) >= 2
        and len(value) <= 120
        and all(all(char.isalpha() or char in "-." for char in word) for word in words)
        and any(char.isalpha() for char in value)
    )


def _parse(qr_texts: list[str], document_type: str, text: str, confidence: float) -> dict:
    lines = [line.strip() for line in text.replace("\r", "\n").splitlines() if line.strip()]
    qr_tokens = []
    for value in qr_texts:
        qr_tokens.extend(part.strip() for part in value.split("|") if part.strip())
    full_text = "\n".join(lines + qr_tokens)
    result = {
        "document_type": document_type,
        "text": text[:12000],
        "confidence": round(max(0.0, min(100.0, confidence)), 1),
        "fields": {},
        "low_confidence_fields": [],
        "qr_read": bool(qr_texts),
    }

    if document_type == "identity":
        national_id = re.search(r"(?<!\d)(\d{12})(?!\d)", full_text)
        if national_id:
            result["fields"]["national_id"] = national_id.group(1)

    name_labels = ("Họ và tên", "Full name", "Họ tên")
    next_field = re.compile(
        r"\b(?:ngày\s*(?:,\s*)?tháng|ngày sinh|date of birth|dob|giới tính|gender|sex|quốc tịch|nationality)\b", re.I
    )
    name = next(
        (candidate for candidate in _label_values(lines, name_labels) if _valid_name(next_field.split(candidate)[0])),
        None,
    )
    if not name:
        for token in qr_tokens:
            if _valid_name(token):
                name = token
                break
    if name and _valid_name(next_field.split(name)[0]):
        result["fields"]["full_name"] = re.sub(r"\s+", " ", next_field.split(name)[0]).strip(" :.-")[:120]

    birth_labels = ("Ngày sinh", "Ngày tháng năm sinh", "Ngày, tháng, năm sinh", "Date of birth", "DOB")
    birth_match = next(
        (
            match
            for candidate in _label_values(lines, birth_labels)
            if (match := DATE_PATTERN.search(candidate)) and _date(match.group(1))
        ),
        None,
    )
    if not birth_match:
        for qr_text in qr_texts:
            parts = [part.strip() for part in qr_text.split("|")]
            if len(parts) >= 4 and DATE_PATTERN.fullmatch(parts[3]):
                birth_match = DATE_PATTERN.search(parts[3])
                break
    if birth_match and (parsed_birth := _date(birth_match.group(1))):
        result["fields"]["date_of_birth"] = parsed_birth

    gender = _label_value(lines, ("Giới tính", "Gender", "Sex"))
    gender_folded = _fold(gender or "")
    if gender_folded in {"nam", "male", "m"}:
        result["fields"]["gender"] = "M"
    elif gender_folded in {"nu", "female", "f"}:
        result["fields"]["gender"] = "F"

    nationality = _label_value(lines, ("Quốc tịch", "Nationality"))
    if nationality:
        result["fields"]["nationality"] = nationality[:100]
    birth_place = _label_value(lines, ("Quê quán", "Place of origin", "Nguyên quán"))
    if birth_place:
        result["fields"]["birth_place"] = birth_place[:250]
    residence = _label_value(lines, ("Nơi thường trú", "Nơi cư trú", "Place of residence", "Residence"))
    if residence:
        result["fields"]["residence"] = residence[:500]
    issue = _label_value(lines, ("Ngày cấp", "Date of issue"))
    issue_date = DATE_PATTERN.search(issue or "")
    if issue_date and (value := _date(issue_date.group(1))):
        result["fields"]["id_issue_date"] = value
    expiry = _label_value(lines, ("Có giá trị đến", "Ngày hết hạn", "Expiry date", "Date of expiry"))
    expiry_date = DATE_PATTERN.search(expiry or "")
    if expiry_date and (value := _date(expiry_date.group(1))):
        result["fields"]["id_expiry_date"] = value

    if document_type == "insurance":
        insurance = _label_value(lines, ("Mã số", "Số thẻ", "Mã thẻ", "Health insurance number"))
        insurance_match = re.search(r"(?<![A-Z0-9])([A-Z]{2}\d{10,13}|\d{10})(?!\d)", insurance or full_text, re.I)
        if insurance_match:
            result["fields"]["insurance_id"] = insurance_match.group(1).upper()
        facility = _label_value(
            lines, ("Nơi đăng ký khám chữa bệnh ban đầu", "Nơi ĐK KCB BĐ", "Initial healthcare facility")
        )
        if facility:
            result["fields"]["initial_facility_name"] = facility[:200]
        facility_code = re.search(r"(?:Mã cơ sở|Facility code)\s*[:.-]?\s*([A-Z0-9]{3,10})", full_text, re.I)
        if facility_code:
            result["fields"]["initial_facility_code"] = facility_code.group(1).upper()
        valid = _label_value(lines, ("Giá trị sử dụng đến", "Có giá trị sử dụng đến", "Valid until"))
        valid_match = DATE_PATTERN.search(valid or "")
        if valid_match and (value := _date(valid_match.group(1))):
            result["fields"]["insurance_valid_until"] = value
        continuous = _label_value(lines, ("Thời điểm đủ 5 năm liên tục", "Đủ 5 năm liên tục", "Five years continuous"))
        continuous_match = DATE_PATTERN.search(continuous or "")
        if continuous_match and (value := _date(continuous_match.group(1))):
            result["fields"]["continuous_five_year_since"] = value

    if confidence < 80:
        result["low_confidence_fields"] = list(result["fields"].keys())
    return result


def recognize_document(data: bytes, expected_type: str) -> dict:
    image = _read_image(data)
    text, confidence, qr_texts = _ocr_one(image)
    folded = _fold(text + " " + " ".join(qr_texts))
    detected = (
        "insurance"
        if any(term in folded for term in ("bao hiem y te", "health insurance", "bhyt", "ma so bhxh"))
        else "identity"
        if any(term in folded for term in ("can cuoc", "cong dan", "personal identification", "so dinh danh"))
        else "unknown"
    )
    parsed = _parse(qr_texts, expected_type, text, confidence)
    parsed["detected_type"] = detected
    parsed["type_mismatch"] = detected != "unknown" and detected != expected_type
    return parsed


def compare_identity_documents(identity: dict | None, insurance: dict | None) -> list[str]:
    warnings = []
    if not identity or not insurance:
        return warnings
    id_fields, insurance_fields = identity.get("fields", {}), insurance.get("fields", {})
    for field in ("full_name", "date_of_birth"):
        left, right = id_fields.get(field), insurance_fields.get(field)
        if left and right and _fold(left).replace(" ", "") != _fold(right).replace(" ", ""):
            warnings.append(f"Thông tin {field} trên CCCD và BHYT không trùng khớp; vui lòng kiểm tra thủ công.")
    return warnings
