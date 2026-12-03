"""Estimator classes referenced by bundled, locally trained research artifacts."""

import numpy as np
from sklearn.linear_model import LogisticRegression


class SmoothedClassWeightLogisticRegression(LogisticRegression):
    """Logistic regression with an adjustable exponent on balanced class weights."""

    def __init__(self, C=1.0, max_iter=100, tol=1e-4, random_state=None, class_weight_exponent=1.0):
        super().__init__(C=C, max_iter=max_iter, tol=tol, random_state=random_state)
        self.class_weight_exponent = class_weight_exponent

    def fit(self, X, y, sample_weight=None):
        labels, counts = np.unique(y, return_counts=True)
        balanced = (len(y) / (len(labels) * counts)) ** self.class_weight_exponent
        weights_by_label = dict(zip(labels, balanced))
        weights = np.asarray([weights_by_label[label] for label in y], dtype=float)
        if sample_weight is not None:
            weights *= np.asarray(sample_weight)
        return super().fit(X, y, sample_weight=weights)
