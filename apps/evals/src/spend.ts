// Budget accounting for a run: what completed attempts and discarded retries spent, and whether a budget is used up.
export type AttemptCost = {
  costUsd: number | null;
  budgetCostUsd?: number;
  judgeCostUsd?: number | null;
  modelCalls?: number;
  tokens?: number;
  judgeTokens?: number;
};

const scale = 1_000_000;
export const validCost = (cost: number | null | undefined): cost is number =>
  typeof cost === 'number' && Number.isFinite(cost) && cost >= 0;
const units = (cost: number) => Math.ceil(cost * scale);
const budgetCost = (attempt: AttemptCost) => attempt.budgetCostUsd ?? attempt.costUsd;

export function sumBudgetCosts(prices: number[]) {
  return prices.reduce((total, price) => total + units(price), 0) / scale;
}

export function createSpend() {
  let knownUnits = 0;
  let unpriced = false;
  return {
    add(attempt: AttemptCost) {
      const modelCost = budgetCost(attempt);
      if (validCost(modelCost)) knownUnits += units(modelCost);
      else if ((attempt.modelCalls ?? 0) > 0 || modelCost != null) unpriced = true;
      if (validCost(attempt.judgeCostUsd)) knownUnits += units(attempt.judgeCostUsd);
      else if ((attempt.judgeTokens ?? 0) > 0 || attempt.judgeCostUsd != null) unpriced = true;
    },
    blocked(budget?: number) {
      return budget !== undefined && (unpriced || knownUnits >= units(budget));
    },
    countedCostUsd: () => knownUnits / scale,
    unpriced: () => unpriced,
  };
}

export function mergeAttemptCosts<T extends AttemptCost>(attempts: T[]) {
  const { budgetCostUsd: _, ...last } = attempts.at(-1)!;
  const sum = (
    price: (attempt: T) => number | null | undefined,
    count: (attempt: T) => number | undefined,
  ) => {
    let total = 0;
    for (const attempt of attempts) {
      const value = price(attempt);
      if (validCost(value)) total += units(value);
      else if (count(attempt) !== 0 || value != null) return null;
    }
    return total / scale;
  };
  const modelCalls = (attempt: T) => attempt.modelCalls;
  const costUsd = sum((attempt) => attempt.costUsd, modelCalls);
  const budgetCostUsd = costUsd === null ? sum(budgetCost, modelCalls) : null;
  return {
    ...last,
    costUsd,
    ...(budgetCostUsd !== null ? { budgetCostUsd } : {}),
    judgeCostUsd: sum(
      (attempt) => attempt.judgeCostUsd,
      (attempt) => attempt.judgeTokens,
    ),
    modelCalls: attempts.reduce((sum, attempt) => sum + (attempt.modelCalls ?? 0), 0),
    tokens: attempts.reduce((sum, attempt) => sum + (attempt.tokens ?? 0), 0),
    judgeTokens: attempts.reduce((sum, attempt) => sum + (attempt.judgeTokens ?? 0), 0),
  };
}
