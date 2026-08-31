import type { PublicMenuIngredient } from "@/features/public-menu/model/public-menu-ingredient";

export function IngredientList({
  ingredients,
  className = "",
}: {
  readonly ingredients: readonly PublicMenuIngredient[];
  readonly className?: string;
}) {
  if (ingredients.length === 0) {
    return null;
  }

  return (
    <div className={className}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="h-px flex-1 bg-olive/25 lg:hidden" />
        <h4 className="nash-label text-olive">Ingredients</h4>
        <span aria-hidden="true" className="h-px flex-1 bg-olive/25" />
      </div>
      <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 lg:justify-start">
        {ingredients.map((ingredient) => (
          <li key={ingredient.id} className="text-[0.82rem] text-ink-soft">
            {ingredient.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
