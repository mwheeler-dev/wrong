export function crowdSummary(others: { answer: string; confidence: number }[]) {
  const totalPredictions = others.length;
  const yesPct = totalPredictions ? Math.round(others.filter(p => p.answer === "YES").length / totalPredictions * 100) : 0;
  return {
    yesPct,
    noPct: totalPredictions ? 100 - yesPct : 0,
    averageConfidence: totalPredictions ? Math.round(others.reduce((sum, p) => sum + p.confidence, 0) / totalPredictions) : 0,
    totalPredictions,
  };
}
