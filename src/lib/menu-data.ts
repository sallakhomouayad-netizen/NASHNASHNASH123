import type { Category, CategoryId, Product } from "@/lib/types";

/**
 * Single source of truth for the menu. Swap this module for a CMS/API call
 * later — every component consumes `Category` / `Product` only.
 */

export const categories: Category[] = [
  {
    id: "croissant",
    name: "Croissant",
    icon: "croissant",
    blurb: "Laminated over three days, baked twice a morning.",
  },
  {
    id: "ice-cream",
    name: "Ice Cream",
    icon: "ice-cream",
    blurb: "Churned in small batches with Levantine milk.",
  },
  {
    id: "ice-tea",
    name: "Ice Tea",
    icon: "ice-tea",
    blurb: "Cold-brewed leaves, fruit pressed the same day.",
  },
  {
    id: "cookie",
    name: "Cookie",
    icon: "cookie",
    blurb: "Thick, slow-rested dough with a molten centre.",
  },
  {
    id: "cupcake",
    name: "Cupcake",
    icon: "cupcake",
    blurb: "Feather crumb, buttercream whipped to order.",
  },
  {
    id: "cake",
    name: "Cake",
    icon: "cake",
    blurb: "Whole cakes and single slices from the pastry room.",
  },
  {
    id: "bread",
    name: "Bread",
    icon: "bread",
    blurb: "Wild yeast, long fermentation, stone-baked.",
  },
  {
    id: "donut",
    name: "Donut",
    icon: "donut",
    blurb: "Proofed overnight, filled after they cool.",
  },
  {
    id: "coffee",
    name: "Coffee",
    icon: "coffee",
    blurb: "Single-origin beans, roasted in the back of the bakery.",
  },
];

/**
 * Category that owns the centre slot on first load. Together with the order
 * above this composes the opening stage as
 * Croissant · Ice Cream · [ICE TEA] · Cookie · Cupcake.
 * The navigator itself stays a plain circular ring — this is configuration,
 * not a special case in the component.
 */
export const INITIAL_CATEGORY_ID: CategoryId = "ice-tea";

/** [name, price, description, ingredients] */
type ProductDraft = [string, number, string, string[]];

const drafts: Record<CategoryId, ProductDraft[]> = {
  croissant: [
    ["Butter Croissant", 12000, "Twenty-seven folds of cultured butter, baked to a shattering crust.", ["Butter", "Wheat", "Milk", "Sea Salt"]],
    ["Almond Croissant", 16000, "Day-two croissant soaked in orange syrup and filled with almond cream.", ["Almond", "Orange", "Butter", "Vanilla"]],
    ["Pistachio Croissant", 19000, "Aleppo pistachio paste piped warm, finished with slivered nuts.", ["Pistachio", "Butter", "Cream", "Honey"]],
    ["Zaatar Croissant", 13000, "Wild thyme, sesame and olive oil folded through the laminate.", ["Zaatar", "Sesame", "Olive Oil", "Sumac"]],
    ["Chocolate Croissant", 15000, "Two batons of 64% dark chocolate in a tall, airy crumb.", ["Cocoa", "Butter", "Wheat", "Milk"]],
    ["Cheese Croissant", 14000, "Aged akkawi and mozzarella, blistered at the edges.", ["Akkawi", "Mozzarella", "Butter", "Nigella"]],
  ],
  "ice-cream": [
    ["Vanilla Bourbon", 14000, "Madagascan vanilla steeped overnight in slow-churned cream.", ["Vanilla", "Cream", "Milk", "Cane Sugar"]],
    ["Pistachio Rose", 18000, "Pistachio praline rippled with a whisper of Damascene rose.", ["Pistachio", "Rose", "Cream", "Honey"]],
    ["Salted Caramel", 16000, "Caramel cooked to the edge of bitter, cut with flaked salt.", ["Caramel", "Sea Salt", "Cream", "Butter"]],
    ["Dark Chocolate", 17000, "Single-origin 70% cocoa, dense and barely sweet.", ["Cocoa", "Cream", "Milk", "Vanilla"]],
    ["Mastic Booza", 18000, "The stretched Levantine classic, pounded with mastic and orchid root.", ["Mastic", "Sahlab", "Milk", "Pistachio"]],
    ["Strawberry Basil", 15000, "Field strawberries macerated with basil leaf and lemon.", ["Strawberry", "Basil", "Lemon", "Cream"]],
  ],
  cookie: [
    ["Oatmeal Raisin Cookie", 18000, "Rolled oats, sultanas plumped in tea, cinnamon and brown butter.", ["Oats", "Raisin", "Cinnamon", "Butter"]],
    ["White Chocolate Cookie", 18000, "White chocolate pools with macadamia and a salted top.", ["White Chocolate", "Macadamia", "Butter", "Sea Salt"]],
    ["Double Chocolate Cookie", 18000, "Cocoa dough loaded with dark chunks, molten from the centre out.", ["Cocoa", "Dark Chocolate", "Butter", "Vanilla"]],
    ["Monster Cookie", 20000, "Everything at once: candy shells, chocolate, oats and peanut.", ["Peanut", "Chocolate", "Oats", "Candy Shell"]],
    ["Biscoff Cheesecake Cookie", 21000, "Spiced biscuit crumb around a cold cheesecake core.", ["Biscoff", "Cream Cheese", "Butter", "Cinnamon"]],
    ["Damascene Cookies Box", 65000, "Nine cookies, chosen by the baker, boxed with a wax seal.", ["Assorted", "Butter", "Chocolate", "Pistachio"]],
  ],
  cupcake: [
    ["Red Velvet Cupcake", 13000, "Buttermilk cocoa crumb under a cream cheese crown.", ["Cocoa", "Buttermilk", "Cream Cheese", "Vanilla"]],
    ["Vanilla Bean Cupcake", 12000, "Split vanilla pods through both the crumb and the buttercream.", ["Vanilla", "Butter", "Milk", "Cane Sugar"]],
    ["Lotus Biscoff Cupcake", 15000, "Speculoos folded in, spread on, and crumbled over.", ["Biscoff", "Butter", "Milk", "Cinnamon"]],
    ["Carrot Walnut Cupcake", 14000, "Grated carrot, toasted walnut, warm spice, tangy frosting.", ["Carrot", "Walnut", "Cinnamon", "Cream Cheese"]],
    ["Lemon Meringue Cupcake", 14000, "Lemon curd centre torched under Italian meringue.", ["Lemon", "Egg White", "Butter", "Vanilla"]],
    ["Double Chocolate Cupcake", 14000, "Dark cocoa sponge, ganache heart, whipped chocolate top.", ["Cocoa", "Dark Chocolate", "Cream", "Butter"]],
  ],
  "ice-tea": [
    ["Blue Lavender", 15000, "Creamy lavender iced tea with blueberry and vanilla notes.", ["Lavender", "Blueberry", "Milk", "Vanilla"]],
    ["Pina Coco", 16000, "Cold-brewed green tea shaken with pineapple and toasted coconut.", ["Pineapple", "Coconut", "Green Tea", "Lime"]],
    ["Apple", 14000, "Green apple pressed over jasmine tea, finished with mint.", ["Apple", "Jasmine", "Mint", "Honey"]],
    ["Vanilla Bean", 15000, "Black tea, vanilla pod and a spoon of raw cane syrup.", ["Vanilla", "Black Tea", "Cane Sugar", "Milk"]],
    ["Peach", 15000, "Roasted oolong kissed with sweet peach, served over ice.", ["Peach", "Oolong", "Lemon", "Honey"]],
    ["Mango Passion", 17000, "Alphonso mango and passion fruit over white tea.", ["Mango", "Passion Fruit", "White Tea", "Lime"]],
  ],
  cake: [
    ["Basque Cheesecake", 22000, "Burnt on top, barely set in the middle, served cool.", ["Cream Cheese", "Egg", "Cream", "Vanilla"]],
    ["Pistachio Layer Cake", 26000, "Four sponges, pistachio praline, mascarpone between each.", ["Pistachio", "Mascarpone", "Cream", "Honey"]],
    ["Tiramisu Slice", 20000, "Espresso-soaked savoiardi under mascarpone and cocoa dust.", ["Espresso", "Mascarpone", "Cocoa", "Egg"]],
    ["Carrot Cake", 19000, "Three spiced layers, walnut praline, cream cheese frosting.", ["Carrot", "Walnut", "Cinnamon", "Cream Cheese"]],
    ["Black Forest", 24000, "Chocolate sponge, sour cherries, barely sweet whipped cream.", ["Cocoa", "Cherry", "Cream", "Kirsch"]],
    ["Lemon Olive Oil Cake", 18000, "Olive oil crumb, lemon syrup, a crackle of sugar on top.", ["Lemon", "Olive Oil", "Almond", "Cane Sugar"]],
  ],
  bread: [
    ["Sourdough Loaf", 16000, "Twenty-four hour levain, blistered crust, open crumb.", ["Wheat", "Levain", "Water", "Sea Salt"]],
    ["Country Baguette", 11000, "Stone-baked, thin crust, pulled apart while warm.", ["Wheat", "Levain", "Water", "Sea Salt"]],
    ["Seeded Rye", 17000, "Dark rye with sunflower, flax and cracked wheat.", ["Rye", "Sunflower", "Flax", "Sea Salt"]],
    ["Brioche Bun", 9000, "Enriched with butter and egg, brushed to a deep gloss.", ["Butter", "Egg", "Milk", "Wheat"]],
    ["Rosemary Focaccia", 15000, "Dimpled, olive oil pooled in every hollow.", ["Olive Oil", "Rosemary", "Wheat", "Sea Salt"]],
    ["Pita Nash", 8000, "Blown in a stone oven, soft enough to fold twice.", ["Wheat", "Water", "Yeast", "Sea Salt"]],
  ],
  coffee: [
    ["Espresso", 7000, "A double shot pulled short, thick and syrupy.", ["Arabica", "Water"]],
    ["Americano", 8000, "Two shots lengthened with hot water, crema intact.", ["Arabica", "Water"]],
    ["Cappuccino", 11000, "Equal parts espresso, steamed milk and dense foam.", ["Arabica", "Milk", "Cocoa"]],
    ["Latte", 12000, "A long shot under silk-textured milk.", ["Arabica", "Milk"]],
    ["Flat White", 12000, "Ristretto base, microfoam poured flat.", ["Arabica", "Milk"]],
    ["Mocha", 14000, "Espresso, dark chocolate and milk, dusted with cocoa.", ["Arabica", "Dark Chocolate", "Milk", "Cocoa"]],
  ],
  donut: [
    ["Glazed Classic", 10000, "Overnight proof, thin vanilla glaze, best within the hour.", ["Wheat", "Milk", "Vanilla", "Cane Sugar"]],
    ["Pistachio Cream", 15000, "Filled cold with pistachio custard, dipped and dusted.", ["Pistachio", "Custard", "Milk", "Butter"]],
    ["Biscoff Filled", 14000, "Speculoos cream inside, caramelised crumb outside.", ["Biscoff", "Cream", "Butter", "Cinnamon"]],
    ["Raspberry Jam", 13000, "Sharp raspberry jam, rolled in vanilla sugar.", ["Raspberry", "Vanilla", "Wheat", "Cane Sugar"]],
    ["Chocolate Sprinkle", 13000, "Dark ganache dip with cocoa nib sprinkles.", ["Cocoa", "Ganache", "Milk", "Butter"]],
    ["Cinnamon Sugar", 11000, "Tossed straight from the fryer in cinnamon sugar.", ["Cinnamon", "Cane Sugar", "Butter", "Wheat"]],
  ],
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const products: Product[] = categories.flatMap((category) =>
  drafts[category.id].map(([name, price, description, ingredients]) => {
    const slug = slugify(name);
    return {
      id: `${category.id}--${slug}`,
      slug,
      name,
      categoryId: category.id,
      price,
      description,
      ingredients,
      image: {
        // Placeholder art: drop the Figma photography in at the same path.
        src: `/products/${slug}.svg`,
        width: 1200,
        height: 900,
        alt: `${name} — Nash artisanal ${category.name.toLowerCase()}`,
      },
    } satisfies Product;
  }),
);

export const categoryById = new Map(categories.map((c) => [c.id, c]));

export function productsByCategory(categoryId: string): Product[] {
  return products.filter((product) => product.categoryId === categoryId);
}
