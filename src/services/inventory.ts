export interface MenuSalesStat {
  menuItemId: string;
  unitsSold30d: number;
  unitsSold90d: number;
}

/**
 * Time-Decayed Weighted Popularity Score:
 * Score = (Units Sold in Last 30 Days * 0.7) + (Units Sold in Last 90 Days * 0.3)
 */
export function calculatePopularityScore(
  unitsSold30d: number,
  unitsSold90d: number
): number {
  return Number((unitsSold30d * 0.7 + unitsSold90d * 0.3).toFixed(2));
}

/**
 * Returns a Set of menuItemIds representing the Top 3 most ordered items per category.
 */
export function getTopPopularIdsByCategory<
  T extends { id: string; category: string },
>(items: T[], stats: MenuSalesStat[]): Set<string> {
  const statMap = new Map<string, number>();
  for (const s of stats) {
    statMap.set(
      s.menuItemId,
      calculatePopularityScore(s.unitsSold30d, s.unitsSold90d)
    );
  }

  const byCategory = new Map<string, { id: string; score: number }[]>();
  for (const item of items) {
    const score = statMap.get(item.id) ?? 0;
    if (score <= 0) continue;
    const list = byCategory.get(item.category) ?? [];
    list.push({ id: item.id, score });
    byCategory.set(item.category, list);
  }

  const popularIds = new Set<string>();
  for (const list of byCategory.values()) {
    list.sort((a, b) => b.score - a.score);
    for (const top of list.slice(0, 3)) {
      popularIds.add(top.id);
    }
  }
  return popularIds;
}

export function calculateWasteLossPaise(
  wastedQty: number,
  homeUseQty: number,
  purchasePricePaise: number
): number {
  return Math.max(0, wastedQty + homeUseQty) * Math.max(0, purchasePricePaise);
}
