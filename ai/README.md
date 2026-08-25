# AI / Machine Learning

Pipeline huấn luyện và đánh giá mô hình dự đoán ESI.

## Cấu trúc

| Thư mục          | Mục đích                                      |
|------------------|-----------------------------------------------|
| `data/`          | Raw / processed datasets                      |
| `notebooks/`     | Jupyter exploratory analysis                  |
| `preprocessing/` | Feature engineering scripts                   |
| `training/`      | Training pipelines (sklearn, XGBoost, …)      |
| `evaluation/`    | Metrics, comparison, SHAP/XAI                 |
| `models/`        | Serialized model artifacts (`.joblib`, …)     |

## Dependencies gợi ý

```bash
pip install pandas numpy scikit-learn xgboost lightgbm catboost shap joblib
```

Không commit dataset nhạy cảm hoặc model production chứa PII.
