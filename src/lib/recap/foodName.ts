import type { RankedFood } from "@/types/recap";

// Menus are parsed from free text, so one dish can be stored under names that
// differ only in case or spacing. Group on this key; never strip accents, which
// would merge different dishes.
export function foodKey(name: string) {
  return tidy(name).toLocaleLowerCase("vi");
}

const tidy = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ");

const collator = new Intl.Collator("vi");

export interface KeyedFood extends RankedFood {
  key: string;
}

/**
 * Sums counts per food key and ranks them: count descending, then name.
 * Each group is shown with its most common spelling.
 */
export function rankFoods(
  entries: Iterable<{ name: string; count: number }>,
): KeyedFood[] {
  const groups = new Map<string, { count: number; spellings: Map<string, number> }>();

  for (const { name, count } of entries) {
    const key = foodKey(name);
    const group = groups.get(key) ?? { count: 0, spellings: new Map() };
    const spelling = tidy(name);
    group.count += count;
    group.spellings.set(spelling, (group.spellings.get(spelling) ?? 0) + count);
    groups.set(key, group);
  }

  return [...groups]
    .map(([key, group]) => ({
      key,
      name: commonestSpelling(group.spellings),
      count: group.count,
    }))
    .sort((a, b) => b.count - a.count || collator.compare(a.name, b.name));
}

function commonestSpelling(spellings: Map<string, number>) {
  return [...spellings].sort(
    ([a, countA], [b, countB]) => countB - countA || collator.compare(a, b),
  )[0][0];
}

/** Drops the internal key before data goes to the page */
export const withoutKey = ({ name, count }: KeyedFood): RankedFood => ({
  name,
  count,
});

/** Names are stored mostly in lowercase ("đậu tẩm hành"); show them capitalized */
export function displayFoodName(name: string) {
  const text = name.trim();
  return text.charAt(0).toLocaleUpperCase("vi") + text.slice(1);
}
