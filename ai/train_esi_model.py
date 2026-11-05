"""Auditable research training for an ESI triage model from triage.csv exports.

This experiment is a small research/demo baseline and is not clinically validated.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import platform
import sys
import zipfile
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    log_loss,
    recall_score,
)
from sklearn.model_selection import GroupShuffleSplit, StratifiedGroupKFold, GridSearchCV
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from app.services.model_estimators import SmoothedClassWeightLogisticRegression


NUMERIC_FEATURES = [
    "temperature_c", "heart_rate_bpm", "respiratory_rate_bpm", "spo2_percent",
    "systolic_bp_mmhg", "diastolic_bp_mmhg", "pain_score",
]
FEATURES_WITH_TEXT = NUMERIC_FEATURES + ["chief_complaint"]
SPLIT_SEED = 42
TEST_SIZE = 0.2


def _file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _audit_full_tables(root: Path) -> tuple[dict, pd.DataFrame]:
    """Audit all full-dataset tables; use only triage rows as model features."""
    ed_dir = root / "ed" if (root / "ed").is_dir() else root
    tables = {}
    for name in ["triage", "edstays", "diagnosis", "medrecon", "pyxis", "vitalsign"]:
        path = ed_dir / f"{name}.csv"
        if not path.is_file():
            raise ValueError(f"Full dataset is missing {path.name}")
        # Count physical lines with buffered binary I/O instead of parsing every
        # column of multi-million-row medication/vitals tables into pandas.
        # Only triage and edstays are parsed below because they feed the audit
        # join and time split; excluded tables are checksummed and inventoried.
        columns = pd.read_csv(path, nrows=0).columns.tolist()
        with path.open("rb") as stream:
            rows = max(0, sum(1 for _ in stream) - 1)
        tables[name] = {"rows": rows, "columns": columns, "unique_subjects": None, "unique_stays": None,
            "unique_id_counts_note": "not computed for dataset inventory; triage cohort counts are reported separately",
            "sha256_uncompressed_csv": _file_sha256(path), "bytes": path.stat().st_size}
        print(f"Audited {name}: {rows:,} rows, {path.stat().st_size / (1024 ** 2):.1f} MiB", file=sys.stderr, flush=True)
    raw = pd.read_csv(ed_dir / "triage.csv", low_memory=False)
    edstays = pd.read_csv(ed_dir / "edstays.csv", usecols=["subject_id", "stay_id", "intime"])
    if edstays.duplicated(["subject_id", "stay_id"]).any():
        raise ValueError("edstays has duplicate subject_id/stay_id keys")
    raw = raw.merge(edstays, on=["subject_id", "stay_id"], how="left", validate="one_to_one", indicator=True)
    matched = int(raw["_merge"].eq("both").sum())
    unmatched = int(raw["_merge"].eq("left_only").sum())
    if unmatched:
        raise ValueError(f"{unmatched} triage rows do not link to edstays")
    raw.drop(columns="_merge", inplace=True)
    manifest = {
        "dataset_format": "MIMIC-IV-ED extracted CSV directory",
        "tables": tables,
        "triage_edstays_link": {"keys": ["subject_id", "stay_id"], "matched_rows": matched, "unmatched_rows": unmatched},
        "feature_policy": {
            "training_source": "triage.csv only",
            "edstays.intime": "audited for completeness only; patient-specific date shifts make cross-patient chronological splits invalid",
            "excluded_edstays_columns": ["hadm_id", "outtime", "gender", "race", "arrival_transport", "disposition"],
            "excluded_tables_and_reasons": {
                "diagnosis": "coded after discharge; target leakage risk",
                "medrecon": "not guaranteed available at initial triage",
                "pyxis": "ED medication dispensing occurs after triage",
                "vitalsign": "longitudinal measurements may occur after triage",
            },
        },
    }
    return manifest, raw


def load_dataset(source_path: Path) -> tuple[pd.DataFrame, dict]:
    """Load either a triage ZIP or the complete extracted dataset directory."""
    source_path = source_path.resolve()
    full_manifest = None
    if source_path.is_dir():
        full_manifest, raw = _audit_full_tables(source_path)
    else:
        with zipfile.ZipFile(source_path) as archive:
            matches = [name for name in archive.namelist() if Path(name).name.lower() == "triage.csv"]
            if len(matches) != 1:
                raise ValueError(f"Expected exactly one triage.csv in archive, found {len(matches)}")
            with archive.open(matches[0]) as file:
                raw = pd.read_csv(file)

    source_rows = len(raw)
    required = {"subject_id", "stay_id", "acuity", "temperature", "heartrate", "resprate", "o2sat", "sbp", "dbp", "pain", "chiefcomplaint"}
    absent = sorted(required - set(raw.columns))
    if absent:
        raise ValueError(f"triage.csv missing required columns: {', '.join(absent)}")

    data = raw.rename(columns={
        "temperature": "temperature_c", "heartrate": "heart_rate_bpm",
        "resprate": "respiratory_rate_bpm", "o2sat": "spo2_percent",
        "sbp": "systolic_bp_mmhg", "dbp": "diastolic_bp_mmhg",
        "pain": "pain_score",
        "chiefcomplaint": "chief_complaint",
    }).copy()
    for col in NUMERIC_FEATURES + ["acuity"]:
        data[col] = pd.to_numeric(data[col], errors="coerce")
    data["chief_complaint"] = data["chief_complaint"].fillna("").astype(str).str.normalize("NFKC").str.replace(r"\s+", " ", regex=True).str.strip()
    placeholder_mask = data["chief_complaint"].str.contains(r"_{2,}", regex=True)
    data.loc[placeholder_mask, "chief_complaint"] = ""
    complaint_empty = data["chief_complaint"].eq("")
    pain_invalid = ~data["pain_score"].between(0, 10, inclusive="both")
    data.loc[pain_invalid, "pain_score"] = np.nan

    # MIMIC-IV-ED uses Fahrenheit values in this field. Convert physiologically
    # plausible Fahrenheit values; values in Celsius range are retained.
    temp = data["temperature_c"]
    fahrenheit_mask = temp.between(50, 110, inclusive="both")
    data.loc[fahrenheit_mask, "temperature_c"] = (temp[fahrenheit_mask] - 32) * (5 / 9)
    data.loc[~data["temperature_c"].between(20, 50), "temperature_c"] = np.nan

    audit = {
        "source_table": "triage.csv (triage-time snapshot; no joins to post-triage tables)",
        "source_rows": int(source_rows),
        "unique_subjects": int(raw["subject_id"].nunique(dropna=True)),
        "unique_visits": int(raw["stay_id"].nunique(dropna=True)),
        "missing_by_column_before_label_filter": {str(k): int(v) for k, v in raw.isna().sum().items()},
        "temperature_unit_rule": "50–110 interpreted as Fahrenheit and converted to Celsius; values outside plausible 20–50 C set missing",
        "temperature_fahrenheit_converted": int(fahrenheit_mask.sum()),
        "complaint_placeholder_rows_masked": int(placeholder_mask.sum()),
        "empty_complaint_rows_after_cleaning": int(complaint_empty.sum()),
        "pain_scores_outside_0_10_set_missing": int(pain_invalid.sum()),
        "acuity_rows_missing_label": int(data["acuity"].isna().sum()),
    }
    if full_manifest:
        audit["full_dataset_manifest"] = full_manifest
        audit["intime_range"] = {
            "min": str(pd.to_datetime(data["intime"], errors="coerce").min()),
            "max": str(pd.to_datetime(data["intime"], errors="coerce").max()),
        }
    data = data[data["acuity"].isin([1, 2, 3, 4, 5])].copy()
    data["acuity"] = data["acuity"].astype(int)
    audit["labeled_rows"] = int(len(data))
    audit["label_distribution"] = {str(int(k)): int(v) for k, v in data["acuity"].value_counts().sort_index().items()}
    audit["missing_features_after_unit_conversion"] = {k: int(data[k].isna().sum()) for k in NUMERIC_FEATURES}
    audit["label_definition"] = "acuity from triage.csv; ESI 1 is highest acuity, ESI 5 lowest"
    audit["text_language_scope"] = "chiefcomplaint source fields are English; this run does not evaluate Vietnamese clinical language"
    return data.reset_index(drop=True), audit


def build_pipeline(*, include_text: bool, estimator=None, include_char: bool = False) -> Pipeline:
    numeric = Pipeline([("imputer", SimpleImputer(strategy="median", add_indicator=True)), ("scale", StandardScaler())])
    transformers = [("numeric", numeric, NUMERIC_FEATURES)]
    if include_text:
        transformers.append(("text", TfidfVectorizer(lowercase=True, strip_accents="unicode", ngram_range=(1, 2), min_df=3, max_df=0.995, max_features=80_000, sublinear_tf=True, dtype=np.float32), "chief_complaint"))
    if include_char:
        transformers.append(("char", TfidfVectorizer(analyzer="char_wb", lowercase=True, ngram_range=(3, 5), min_df=5, max_features=50_000, sublinear_tf=True, dtype=np.float32), "chief_complaint"))
    features = ColumnTransformer(transformers=transformers, remainder="drop")
    classifier = estimator if estimator is not None else LogisticRegression(
        max_iter=300 if not include_text else 700,
        class_weight="balanced",
        solver="lbfgs" if not include_text else "saga",
        tol=1e-3,
        random_state=SPLIT_SEED,
    )
    return Pipeline([("features", features), ("classifier", classifier)])


def split_by_subject(data: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
    if data["subject_id"].nunique(dropna=True) < 2 or data["subject_id"].isna().any():
        raise ValueError("A subject_id is missing or there are too few subjects for a grouped holdout split")
    y = data["acuity"]
    groups = data["subject_id"]
    for train_idx, test_idx in GroupShuffleSplit(n_splits=100, test_size=TEST_SIZE, random_state=SPLIT_SEED).split(data, y, groups):
        if set(y.iloc[train_idx].unique()) == set(y.unique()):
            if set(groups.iloc[train_idx]).intersection(set(groups.iloc[test_idx])):
                raise AssertionError("subject leakage in train/test split")
            return train_idx, test_idx
    raise ValueError("Could not find a grouped split with every observed class represented in training")


def _metrics(y_true: pd.Series, predictions: np.ndarray, labels: list[int], probabilities: np.ndarray | None = None) -> dict:
    report = classification_report(y_true, predictions, labels=labels, output_dict=True, zero_division=0)
    high_acuity = y_true.isin([1, 2])
    undertriage = (high_acuity & pd.Series(predictions, index=y_true.index).gt(2))
    result = {
        "accuracy": round(float(accuracy_score(y_true, predictions)), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(y_true, predictions)), 4),
        "macro_f1": round(float(f1_score(y_true, predictions, labels=labels, average="macro", zero_division=0)), 4),
        "per_class_recall": {str(label): round(float(recall_score(y_true, predictions, labels=[label], average="macro", zero_division=0)), 4) for label in labels},
        "classification_report": report,
        "confusion_matrix": confusion_matrix(y_true, predictions, labels=labels).tolist(),
        "confusion_matrix_labels": labels,
        "esi_1_2_recall": round(float((pd.Series(predictions, index=y_true.index)[high_acuity].le(2)).sum() / max(1, high_acuity.sum())), 4),
        "undertriage_count_esi_1_2_predicted_3_5": int(undertriage.sum()),
        "undertriage_rate_among_esi_1_2": round(float(undertriage.sum() / max(1, high_acuity.sum())), 4),
        "overtriage_count_esi_4_5_predicted_1_2": int((y_true.isin([4, 5]) & pd.Series(predictions, index=y_true.index).le(2)).sum()),
        "overtriage_rate_among_esi_4_5": round(float((y_true.isin([4, 5]) & pd.Series(predictions, index=y_true.index).le(2)).sum() / max(1, y_true.isin([4, 5]).sum())), 4),
    }
    if probabilities is not None:
        result["log_loss"] = round(float(log_loss(y_true, probabilities, labels=labels)), 4)
    return result


def _stratified_group_holdout(data: pd.DataFrame) -> tuple[np.ndarray, np.ndarray, dict]:
    """Build a label-stratified holdout while keeping every patient in one fold."""
    if data["subject_id"].isna().any():
        raise ValueError("MIMIC grouped holdout requires subject_id for every labeled visit")
    y, groups = data["acuity"], data["subject_id"]
    splitter = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=SPLIT_SEED)
    for fold, (train_idx, test_idx) in enumerate(splitter.split(data, y, groups)):
        if set(y.iloc[train_idx].unique()) != set(y.unique()) or set(y.iloc[test_idx].unique()) != set(y.unique()):
            continue
        train_subjects, test_subjects = set(groups.iloc[train_idx]), set(groups.iloc[test_idx])
        if train_subjects.intersection(test_subjects):
            raise AssertionError("subject leakage in stratified group holdout")
        return train_idx, test_idx, {
            "method": "StratifiedGroupKFold by subject_id", "n_splits": 5,
            "selected_fold": fold, "seed": SPLIT_SEED,
            "train_rows": len(train_idx), "test_rows": len(test_idx),
            "train_subjects": len(train_subjects), "test_subjects": len(test_subjects),
            "subject_overlap": 0,
            "label_distribution_train": {str(int(k)): int(v) for k, v in y.iloc[train_idx].value_counts().sort_index().items()},
            "label_distribution_test": {str(int(k)): int(v) for k, v in y.iloc[test_idx].value_counts().sort_index().items()},
        }
    raise ValueError("Could not construct a stratified patient-disjoint holdout containing all acuity classes")


def train(zip_path: Path, output_path: Path, report_path: Path) -> dict:
    print("Loading and auditing dataset...", file=sys.stderr, flush=True)
    data, audit = load_dataset(zip_path)
    is_full = "intime" in data.columns
    if is_full:
        train_idx, test_idx, split_info = _stratified_group_holdout(data)
    else:
        train_idx, test_idx = split_by_subject(data)
        split_info = {"method": "GroupShuffleSplit by subject_id", "seed": SPLIT_SEED, "test_size": TEST_SIZE,
            "train_rows": len(train_idx), "test_rows": len(test_idx),
            "train_subjects": int(data.iloc[train_idx].subject_id.nunique()), "test_subjects": int(data.iloc[test_idx].subject_id.nunique()), "subject_overlap": 0}
    labels = sorted(int(x) for x in data["acuity"].unique())
    X = data[FEATURES_WITH_TEXT]
    y = data["acuity"]
    X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
    y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]

    # All preprocessing/vectorization lives inside each pipeline and is fit on train only.
    models = {"clinical_only_logistic": build_pipeline(include_text=False), "clinical_plus_text_logistic": build_pipeline(include_text=True)}
    if is_full:
        models["clinical_plus_word_char_logistic"] = build_pipeline(
            include_text=True, include_char=True,
            estimator=SmoothedClassWeightLogisticRegression(class_weight_exponent=1.0, random_state=SPLIT_SEED),
        )
    else:
        models["clinical_plus_text_random_forest"] = build_pipeline(include_text=False, estimator=RandomForestClassifier(n_estimators=300, class_weight="balanced_subsample", random_state=SPLIT_SEED, min_samples_leaf=2, n_jobs=-1))
    metrics = {}
    predictions = {}
    for name, model in models.items():
        print(f"Fitting holdout comparison: {name}", file=sys.stderr, flush=True)
        model.fit(X_train, y_train)
        predictions[name] = model.predict(X_test)
        metrics[name] = _metrics(y_test, predictions[name], labels, model.predict_proba(X_test))

    tuning = {"performed": False, "reason": "small ZIP fixtures use fixed baseline settings"}
    if is_full:
        # Tune regularization on a bounded, subject-grouped training-only sample;
        # the final evaluation cohort remains untouched until model comparison.
        sample_size = min(15_000, len(X_train))
        if sample_size < len(X_train):
            sample_idx = np.random.default_rng(SPLIT_SEED).choice(len(X_train), sample_size, replace=False)
            X_tune, y_tune = X_train.iloc[sample_idx], y_train.iloc[sample_idx]
            groups_tune = data.iloc[train_idx].iloc[sample_idx]["subject_id"]
        else:
            X_tune, y_tune = X_train, y_train
            groups_tune = data.iloc[train_idx]["subject_id"]
        cv = StratifiedGroupKFold(n_splits=3, shuffle=True, random_state=SPLIT_SEED)
        search = GridSearchCV(
            build_pipeline(include_text=True, include_char=True, estimator=SmoothedClassWeightLogisticRegression(max_iter=350, tol=2e-3, random_state=SPLIT_SEED)),
            {"classifier__C": [1.0], "classifier__class_weight_exponent": [0.0, 0.5, 1.0]},
            scoring="f1_macro", cv=cv, n_jobs=1, refit=True, verbose=1,
        )
        print(f"Tuning class-balance strength on {len(X_tune):,} training-only rows (3-fold grouped CV)...", file=sys.stderr, flush=True)
        search.fit(X_tune, y_tune, groups=groups_tune)
        best_c = float(search.best_params_["classifier__C"])
        best_weight_exponent = float(search.best_params_["classifier__class_weight_exponent"])
        selected = build_pipeline(include_text=True, include_char=True, estimator=SmoothedClassWeightLogisticRegression(
            C=best_c, max_iter=700, class_weight_exponent=best_weight_exponent, tol=1e-3, random_state=SPLIT_SEED,
        ))
        # Report tuned selection separately and keep all candidates' holdout results comparable.
        selected.fit(X_train, y_train)
        metrics["clinical_plus_word_char_smoothed_logistic"] = _metrics(y_test, selected.predict(X_test), labels, selected.predict_proba(X_test))
        tuning = {"performed": True, "method": "3-fold StratifiedGroupKFold on training-only sample", "sample_rows": len(X_tune), "parameters": {"C": [1.0], "class_weight_exponent": [0.0, 0.5, 1.0]}, "best_c": best_c, "best_class_weight_exponent": best_weight_exponent, "best_cv_macro_f1": round(float(search.best_score_), 4), "cv_subject_overlap": 0, "max_iter": 350}
        selected_model_name = "clinical_plus_word_char_smoothed_logistic"

    if not is_full:
        selected = models["clinical_plus_text_logistic"]
        selected_model_name = "clinical_plus_text_logistic"
    # Refit the selected configuration on every labeled visit only after reporting holdout metrics.
    print("Refitting selected model on all labeled visits...", file=sys.stderr, flush=True)
    selected.fit(X, y)
    transformed_train = selected.named_steps["features"].transform(X_train.iloc[: min(5000, len(X_train))])
    background = transformed_train[: min(50, transformed_train.shape[0])]
    try:
        import shap
        explainer = shap.LinearExplainer(selected.named_steps["classifier"], background)
        explainer_status = {"available": True, "method": "shap.LinearExplainer", "output_unit": "class log-odds", "version": shap.__version__}
    except Exception as exc:
        # Training still emits a useful artifact, but the runtime must then
        # report explanation unavailable rather than inventing SHAP values.
        explainer = None
        explainer_status = {"available": False, "method": None, "error": f"{type(exc).__name__}: {exc}"}

    output_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    metadata = {
        "model_name": "esi-logistic-clinical-text",
        "version": "research-full-2" if is_full else "research-1",
        "features": FEATURES_WITH_TEXT,
        "numeric_features": NUMERIC_FEATURES,
        "temperature_unit": "C",
        "classes": labels,
        "random_state": SPLIT_SEED,
        "split": split_info["method"],
        "explanation": explainer_status,
        "limitations": [
            "Research model only; not clinically validated and must not be used to make patient-care decisions.",
            "Source chief complaints are English; Vietnamese performance was not evaluated.",
            f"Observed acuity distribution: {audit['label_distribution']}; ESI-5 is uncommon and all class-level estimates, especially ESI-5 precision/recall, require cautious interpretation.",
            "Classifier probabilities are not calibrated clinical correctness probabilities.",
        ],
    }
    report = {
        "dataset": zip_path.name,
        "dataset_sha256": audit.get("full_dataset_manifest", {}).get("tables", {}).get("triage", {}).get("sha256_uncompressed_csv") if is_full else hashlib.sha256(zip_path.read_bytes()).hexdigest(),
        "audit": audit,
        "split": split_info,
        "evaluation_design": "Patient-disjoint, label-stratified holdout. MIMIC date fields are not used for chronological splitting because timestamps are shifted independently by patient.",
        "features": FEATURES_WITH_TEXT,
        "excluded_columns": ["subject_id", "stay_id", "intime (patient-specific deidentified date; not a feature)", "acuity is target only", "age/gender/race", "diagnosis/medication/post-triage data"],
        "labels_in_model": labels,
        "comparison": metrics,
        "selected_model": selected_model_name,
        "hyperparameter_tuning": tuning,
        "final_artifact_refit_scope": "all labeled visits after holdout evaluation",
        "model_configurations": {
            "clinical_only_logistic": {"max_iter": 300, "class_weight": "balanced", "solver": "lbfgs", "tolerance": 1e-3, "random_state": SPLIT_SEED},
            "word_char_logistic_tuned": {"max_iter": 700 if is_full else 700, "class_weight_exponent": tuning.get("best_class_weight_exponent", 1.0), "solver": "saga", "tolerance": 1e-3, "C": tuning.get("best_c", 1.0), "random_state": SPLIT_SEED},
            "random_forest": {"n_estimators": 300, "class_weight": "balanced_subsample", "min_samples_leaf": 2, "random_state": SPLIT_SEED},
            "numeric_preprocessing": {"imputer": "median with missing indicators", "scaler": "StandardScaler"},
            "text_preprocessing": {"vectorizers": ["word TF-IDF 1–2 grams", "character TF-IDF char_wb 3–5 grams" if is_full else None], "word_min_df": 3, "word_max_df": 0.995, "word_max_features": 80000, "char_min_df": 5, "char_max_features": 50000 if is_full else None, "fit_scope": "training split for holdout evaluation; all labeled rows for final artifact after evaluation"},
        },
        "explanation": explainer_status,
        "seed": SPLIT_SEED,
        "versions": {"python": platform.python_version(), "pandas": pd.__version__, "scikit_learn": sklearn.__version__, "shap": explainer_status.get("version")},
        "warning": "Research-only exploratory metrics; not clinical validation. MIMIC labels are retrospective triage acuity, not adjudicated ground truth. Do not interpret model confidence as probability of clinical correctness.",
    }
    joblib.dump({"model": selected, "labels": labels, "numeric_features": NUMERIC_FEATURES, "metadata": metadata, "training_report": report, "shap_explainer": explainer}, output_path)
    report["artifact_sha256"] = hashlib.sha256(output_path.read_bytes()).hexdigest()
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip_path", type=Path, help="triage ZIP or extracted MIMIC-IV-ED dataset directory")
    parser.add_argument("--output", type=Path, default=Path("ai/models/esi_model_optimized.joblib"))
    parser.add_argument("--report", type=Path, default=Path("ai/models/training_report_optimized.json"))
    args = parser.parse_args()
    print(json.dumps(train(args.zip_path.resolve(), args.output, args.report), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
