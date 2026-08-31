/** Phase-4-ready Category model, intentionally separate from legacy string IDs. */
export interface PublicMenuCategory {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly sortAt: number;
  readonly image: string | null;
}
