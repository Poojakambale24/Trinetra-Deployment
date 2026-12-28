export const resultFigures = {
  models: [
    ["False positive rate","results/01_independent_fpr.png","Independent test FPR on normal candidates. Normal candidates are not certified clean."],
    ["Precision, recall and F1","results/02_independent_window_metrics.png","Window-level metrics on the constructed normal and post-onset mixture."],
    ["Class-wise event recall","results/03_independent_event_recall.png","Operational events and simulated manipulation and replay scenarios, including uncovered events."],
    ["Detection delay and coverage","results/08_latency_and_coverage.png","Median delay among detected operational events. Coverage uses all 10 operational events. Retrospective results reuse the examined test split."],
    ["XGBoost pattern classification","results/14_classifier_confusion_rolling.png","Rolling post-onset classification with and without abstention. Rows are true patterns and columns are predictions."]
  ],
  isolation: [
    ["Isolation Forest tuning","results/isolation-forest-tuning.webp","Validation false alarm rate at approximately 80% recall across tuning stages."],
    ["Isolation Forest confusion matrix","results/if-confusion.webp","Validation confusion matrix at the selected recall threshold."],
    ["Isolation Forest ROC curves","results/if-roc.webp","Validation ROC comparison of baseline, tuned and best configurations."]
  ]
};
