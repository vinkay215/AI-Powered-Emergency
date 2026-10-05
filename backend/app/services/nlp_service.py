"""Mock NLP Symptom Processing Service."""

import re

class MockNlpService:
    """Mock service giả lập NLP Pipeline để xử lý symptom descriptions."""

    def process_symptoms(self, chief_complaint: str) -> list[str]:
        """
        Trích xuất các keywords / symptoms từ câu lý do đến khám.
        Ở đây dùng regex đơn giản để map một số từ khóa phổ biến sang standard tags.
        """
        if not chief_complaint:
            return []
            
        text = chief_complaint.lower()
        symptoms = set()
        
        # Mapping đơn giản (tiếng Việt)
        if re.search(r"đau ngực|tức ngực|nặng ngực", text):
            symptoms.add("chest_pain")
        if re.search(r"khó thở|hụt hơi|ngộp thở", text):
            symptoms.add("shortness_of_breath")
        if re.search(r"đau bụng|quặn bụng", text):
            symptoms.add("abdominal_pain")
        if re.search(r"sốt|nóng lạnh", text):
            symptoms.add("fever")
        if re.search(r"chóng mặt|choáng|ngất", text):
            symptoms.add("dizziness")
        if re.search(r"chảy máu|xuất huyết", text):
            symptoms.add("bleeding")
            
        # Thêm severity modifier
        if re.search(r"dữ dội|nhiều|rất đau|liên tục", text):
            symptoms.add("severity_high")
        elif re.search(r"nhẹ|lâm râm|thoáng qua", text):
            symptoms.add("severity_low")
            
        # Nếu không match được gì thì cho một tag mặc định từ chữ đầu tiên để demo
        if not symptoms:
            # Lấy từ đầu tiên có độ dài > 3 làm keyword
            words = [w for w in re.split(r'\W+', text) if len(w) > 3]
            if words:
                symptoms.add(f"keyword_{words[0]}")
            else:
                symptoms.add("unknown_symptom")
                
        return sorted(list(symptoms))
