# Experimental Notebooks and Research

<cite>
**Referenced Files in This Document**
- [ai/README.md](file://ai/README.md)
- [README.md](file://README.md)
- [docs/architecture/ARCHITECTURE.md](file://docs/architecture/ARCHITECTURE.md)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [.github/workflows/cd.yml](file://.github/workflows/cd.yml)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)
10. [Appendices](#appendices)

## Introduction
This document explains the experimental notebooks and research workflow for model development in the AI-Powered Emergency Triage System. It focuses on how exploratory analysis is organized, how experiments are tracked and compared, and how insights are documented and shared. It also provides guidelines for creating new experimental notebooks, collaborating with the team, and transitioning successful experiments into production code via the training pipeline.

The repository follows a monorepo structure where the AI module contains dedicated folders for data, notebooks, preprocessing, training, evaluation, and models. The CI pipeline validates backend imports and runs selected tests, while CD is configured as a placeholder for future deployment automation.

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [README.md:1-134](file://README.md#L1-L134)
- [docs/architecture/ARCHITECTURE.md:1-126](file://docs/architecture/ARCHITECTURE.md#L1-L126)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

## Project Structure
The AI workspace is organized to support reproducible research and clear separation between exploration and productionization:
- ai/data: Raw and processed datasets used by notebooks and pipelines
- ai/notebooks: Jupyter notebooks for exploratory analysis and experimentation
- ai/preprocessing: Feature engineering scripts that can be reused by training
- ai/training: Production-ready training pipelines (e.g., scikit-learn, XGBoost)
- ai/evaluation: Metrics computation, model comparison, and explainability (SHAP/XAI)
- ai/models: Serialized artifacts (e.g., .joblib) for validated models

The monorepo architecture places the AI module alongside frontend, backend, database, docs, tests, and scripts, enabling end-to-end traceability from experiment to deployment.

```mermaid
graph TB
subgraph "AI Module"
A_data["ai/data"]
A_nb["ai/notebooks"]
A_prep["ai/preprocessing"]
A_train["ai/training"]
A_eval["ai/evaluation"]
A_models["ai/models"]
end
A_nb --> A_data
A_nb --> A_prep
A_prep --> A_train
A_train --> A_eval
A_train --> A_models
A_eval --> A_models
```

**Diagram sources**
- [docs/architecture/ARCHITECTURE.md:84-91](file://docs/architecture/ARCHITECTURE.md#L84-L91)
- [ai/README.md:5-14](file://ai/README.md#L5-L14)

**Section sources**
- [docs/architecture/ARCHITECTURE.md:84-91](file://docs/architecture/ARCHITECTURE.md#L84-L91)
- [ai/README.md:5-14](file://ai/README.md#L5-L14)

## Core Components
- Data layer: Centralized storage for raw and processed datasets consumed by notebooks and pipelines.
- Notebook layer: Jupyter-based environment for hypothesis testing, feature exploration, and quick prototyping.
- Preprocessing layer: Reusable feature engineering logic that ensures consistency between experiments and production.
- Training layer: Deterministic pipelines that can be versioned and re-run to reproduce results.
- Evaluation layer: Standardized metrics and explainability tools to compare models and interpret predictions.
- Models layer: Versioned artifacts for validated models ready for integration or deployment.

These components form a clear progression from exploration to production, supporting reproducibility and collaboration.

**Section sources**
- [ai/README.md:5-14](file://ai/README.md#L5-L14)

## Architecture Overview
The research workflow integrates notebooks with the training pipeline and evaluation framework. Experiments begin in notebooks, move into preprocessing and training when promising, and are evaluated using standardized metrics and explainability techniques. Successful experiments produce serialized models that can be integrated into the backend service.

```mermaid
sequenceDiagram
participant NB as "Notebook"
participant PREP as "Preprocessing"
participant TRAIN as "Training Pipeline"
participant EVAL as "Evaluation"
participant MODELS as "Models"
participant API as "Backend Service"
NB->>PREP : "Run feature engineering"
PREP-->>NB : "Processed features"
NB->>TRAIN : "Train candidate models"
TRAIN-->>EVAL : "Model artifacts + logs"
EVAL-->>MODELS : "Persist best model(s)"
MODELS-->>API : "Load model for inference"
```

[No diagram sources needed since this diagram shows conceptual workflow, not actual code structure]

## Detailed Component Analysis

### Notebook Workflow and Reproducibility
- Purpose: Explore data, test hypotheses, and prototype features quickly.
- Best practices:
  - Pin dependencies and random seeds within notebooks to ensure reproducibility.
  - Use relative paths to ai/data and ai/preprocessing to keep notebooks portable.
  - Export key findings and parameters to markdown cells; link to artifacts in ai/models and ai/evaluation.
  - Avoid committing sensitive datasets or PII-containing models per project policy.

```mermaid
flowchart TD
Start(["Start Notebook"]) --> LoadData["Load raw/processed data"]
LoadData --> Explore["Exploratory analysis<br/>and visualization"]
Explore --> Features["Feature engineering<br/>in preprocessing"]
Features --> TrainExp["Train candidate models"]
TrainExp --> Evaluate["Compute metrics<br/>and SHAP/XAI"]
Evaluate --> Decide{"Promising?"}
Decide -- "Yes" --> Persist["Save model artifact<br/>and report"]
Decide -- "No" --> Iterate["Iterate features/hyperparams"]
Iterate --> Features
Persist --> End(["End Notebook"])
```

[No diagram sources needed since this diagram shows conceptual workflow, not actual code structure]

### Experiment Tracking and Results Comparison
- Track each experiment with:
  - A unique notebook or run identifier
  - Dataset version or source reference
  - Preprocessing steps and parameters
  - Model type and hyperparameters
  - Metrics and explainability outputs
- Compare results in ai/evaluation using consistent metrics and visualizations.
- Persist top-performing models in ai/models with descriptive filenames or tags.

```mermaid
graph LR
NB1["Experiment A"] --> MET_A["Metrics A"]
NB2["Experiment B"] --> MET_B["Metrics B"]
NB3["Experiment C"] --> MET_C["Metrics C"]
MET_A --> COMPARE["Comparison Dashboard"]
MET_B --> COMPARE
MET_C --> COMPARE
COMPARE --> WINNER["Select Best Model"]
WINNER --> SAVE["Save to ai/models"]
```

[No diagram sources needed since this diagram shows conceptual workflow, not actual code structure]

### Transitioning Experiments to Production Code
- When an experiment succeeds:
  - Extract preprocessing and training logic into reusable scripts under ai/preprocessing and ai/training.
  - Add tests or validation checks to ensure stability.
  - Serialize the model to ai/models and document inputs/outputs.
  - Integrate with the backend service to serve predictions via the API.

```mermaid
sequenceDiagram
participant NB as "Notebook"
participant PREP as "Preprocessing"
participant TRAIN as "Training Pipeline"
participant EVAL as "Evaluation"
participant API as "Backend Service"
NB->>PREP : "Extract feature logic"
NB->>TRAIN : "Convert to deterministic pipeline"
TRAIN-->>EVAL : "Run validation"
EVAL-->>TRAIN : "Approve model"
TRAIN-->>API : "Provide model artifact"
API-->>API : "Serve inference endpoint"
```

[No diagram sources needed since this diagram shows conceptual workflow, not actual code structure]

### Integration Between Notebooks and Main Training Pipeline
- Notebooks should call preprocessing modules and training scripts rather than duplicating logic.
- Use configuration files or environment variables to parameterize runs consistently.
- Log all runs with metadata (dataset version, parameters, metrics) to enable auditability.

```mermaid
graph TB
NB["Notebook"] --> CFG["Config / Params"]
NB --> PREP["Preprocessing Script"]
PREP --> TRAIN["Training Pipeline"]
TRAIN --> EVAL["Evaluation Script"]
EVAL --> ARTIFACTS["Model Artifacts"]
```

[No diagram sources needed since this diagram shows conceptual workflow, not actual code structure]

### Version Control Strategies for Experimental Work
- Use branches for major experiments and merge small changes directly when safe.
- Tag releases when a model reaches a stable state.
- Keep notebooks lightweight; store large artifacts and datasets outside version control per policy.
- Commit meaningful messages describing the experiment’s goal, changes, and outcomes.

**Section sources**
- [README.md:111-134](file://README.md#L111-L134)

### Collaboration Workflows for Model Research
- Share notebooks with clear documentation in markdown cells.
- Discuss results in pull requests before merging significant changes.
- Use consistent formatting and avoid mixing unrelated formatting changes with business logic.
- Leverage CI to validate backend imports and critical tests before merges.

**Section sources**
- [README.md:111-134](file://README.md#L111-L134)
- [.github/workflows/ci.yml:10-27](file://.github/workflows/ci.yml#L10-L27)

## Dependency Analysis
The AI module depends on external libraries for data processing, modeling, and explainability. The project recommends installing pandas, numpy, scikit-learn, xgboost, lightgbm, catboost, shap, and joblib. These dependencies support both notebook exploration and production training/evaluation.

```mermaid
graph TB
NB["Notebooks"] --> LIBS["ML Libraries"]
PREP["Preprocessing"] --> LIBS
TRAIN["Training Pipeline"] --> LIBS
EVAL["Evaluation"] --> LIBS
MODELS["Model Artifacts"] --> LIBS
```

**Diagram sources**
- [ai/README.md:16-20](file://ai/README.md#L16-L20)

**Section sources**
- [ai/README.md:16-20](file://ai/README.md#L16-L20)

## Performance Considerations
- Prefer vectorized operations and efficient data structures in preprocessing to reduce runtime.
- Use cross-validation and early stopping in training to avoid overfitting and unnecessary compute.
- Cache intermediate results in notebooks to speed up iteration.
- Limit dataset sizes during exploration; use subsets until performance is validated.
- Monitor memory usage and consider incremental processing for large datasets.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Environment setup:
  - Ensure Python version matches the project specification and install dependencies from requirements.
  - Verify database connectivity if notebooks read from PostgreSQL; confirm host, port, credentials, and schema.
- Common issues:
  - Import errors: Confirm virtual environment activation and correct working directory.
  - Data path errors: Use relative paths to ai/data and verify file existence.
  - Model loading errors: Validate artifact versions and library compatibility.
- Validation:
  - Run backend import checks and unit tests via CI to catch issues early.
  - Use health endpoints to verify backend readiness before integrating models.

**Section sources**
- [README.md:49-81](file://README.md#L49-L81)
- [.github/workflows/ci.yml:10-27](file://.github/workflows/ci.yml#L10-L27)

## Conclusion
The AI module provides a structured workflow for experimental research, from notebooks to production-ready models. By separating concerns across data, preprocessing, training, evaluation, and models, the team can iterate quickly while maintaining reproducibility and quality. Following the guidelines for tracking experiments, comparing results, and transitioning successful work into production ensures reliable delivery and effective collaboration.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Guidelines for Creating New Experimental Notebooks
- Start with a clear objective and hypothesis.
- Pin dependencies and set random seeds for reproducibility.
- Use ai/preprocessing and ai/data paths consistently.
- Document assumptions, parameters, and outcomes in markdown cells.
- Save key artifacts to ai/models and reports to ai/evaluation.

[No sources needed since this section provides general guidance]

### Sharing Findings with the Team
- Include a summary of goals, methods, results, and next steps.
- Link to notebooks, artifacts, and evaluation reports.
- Open a pull request for significant changes and request review.
- Update relevant documentation if processes or interfaces change.

[No sources needed since this section provides general guidance]

### Transition Checklist for Production Readiness
- Extract and test preprocessing and training logic.
- Validate model performance and explainability.
- Serialize and version the model artifact.
- Integrate with backend service and add monitoring.
- Update CI/CD as needed for automated validation and deployment.

[No sources needed since this section provides general guidance]