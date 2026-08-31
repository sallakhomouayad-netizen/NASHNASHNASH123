export type CategoryFanSlot = 0 | 1 | 2 | 3;

/** Shortest signed distance from `active` to `index` around the ring. */
export function getCircularCategoryOffset(
  index: number,
  active: number,
  total: number,
): number {
  if (total <= 0) {
    return 0;
  }

  const half = Math.floor(total / 2);
  let delta = index - active;
  if (delta > half) delta -= total;
  if (delta < -half) delta += total;
  return delta;
}

/** slot 0 = active, 1 = inner, 2 = outer, 3 = parked off-stage. */
export function getCategoryFanSlot(offset: number): CategoryFanSlot {
  return Math.min(Math.abs(offset), 3) as CategoryFanSlot;
}

export function canRotateCategoryFan(total: number): boolean {
  return total > 1;
}

export function getNextCategoryIndex(
  activeIndex: number,
  delta: number,
  total: number,
): number {
  if (!canRotateCategoryFan(total)) {
    return Math.max(0, activeIndex);
  }
  return (activeIndex + delta + total) % total;
}
