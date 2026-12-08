// Búsqueda de alimentos: pura, con ranking, sinónimos chilenos/latinoamericanos y tolerancia a typos.

export const DEFAULT_SEARCH_LIMIT = 30;

// Grupos de sinónimos (ya normalizados y en singular). Cada miembro equivale a los demás.
const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['palta', 'aguacate'],
  ['poroto', 'frijol', 'judia'],
  ['poroto verde', 'judia verde', 'ejote'],
  ['choclo', 'maiz', 'elote'],
  ['zapallo', 'calabaza'],
  ['frutilla', 'fresa'],
  ['durazno', 'melocoton'],
  ['platano', 'banana', 'banano'],
  ['papa', 'patata'],
  ['arveja', 'guisante'],
  ['betarraga', 'remolacha'],
  ['mani', 'cacahuete', 'cacahuate'],
  ['jugo', 'zumo'],
  ['queque', 'bizcocho'],
  ['marraqueta', 'hallulla', 'pan'],
  ['cecina', 'fiambre'],
  ['longaniza', 'salchicha'],
  ['pimenton', 'pimiento'],
  ['aji', 'chile'],
  ['crema', 'nata'],
  ['manjar', 'dulce de leche'],
  ['pollo', 'ave'],
  ['vacuno', 're', 'carne'],
  ['cerdo', 'chancho'],
  ['damasco', 'albaricoque'],
  ['camote', 'batata'],
  ['champinon', 'hongo'],
  ['camaron', 'gamba'],
  ['tocino', 'bacon'],
  ['yogur', 'yogurt'],
  ['cilantro', 'culantro'],
  ['completo', 'hot dog', 'hotdog'],
  ['cortado', 'macchiato'],
  ['capuchino', 'cappuccino'],
  ['cabrita', 'palomita'],
  ['fideo', 'pasta'],
];

const vowels = 'aeiou';

// Singular simple: quita "es" tras consonante ("limones") o "s" ("papas") si la palabra tiene más de 3 letras.
function singular(word: string): string {
  if (word.length <= 3 || !word.endsWith('s')) return word;
  if (word.endsWith('es') && !vowels.includes(word[word.length - 3]!)) return word.slice(0, -2);
  return word.slice(0, -1);
}

export function normalizeWords(value: string): string[] {
  const plain = value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ\s]/g, ' ');
  return plain.split(/\s+/).filter(Boolean).map(singular);
}

// "re" (res) se normaliza como "re" tras el singular; se normalizan los grupos con la misma función.
const GROUPS = SYNONYM_GROUPS.map((group) => group.map((phrase) => phrase.split(' ').map(singular)));

// Distancia de Damerau (transposición adyacente incluida) acotada a 1.
function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  if (restA.length === restB.length) {
    if (restA.slice(1) === restB.slice(1)) return true; // sustitución
    return restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2); // transposición
  }
  return restA.length > restB.length ? restA.slice(1) === restB : restB.slice(1) === restA; // inserción/borrado
}

function containsSequence(words: string[], phrase: string[], at: number): boolean {
  return phrase.every((word, i) => words[at + i] === word);
}

// Variantes de la consulta sustituyendo una frase por cada sinónimo de su grupo.
function synonymVariants(query: string[]): string[][] {
  const variants: string[][] = [];
  for (const group of GROUPS) {
    for (const phrase of group) {
      for (let at = 0; at + phrase.length <= query.length; at++) {
        if (!containsSequence(query, phrase, at)) continue;
        for (const other of group) {
          if (other === phrase) continue;
          variants.push([...query.slice(0, at), ...other, ...query.slice(at + phrase.length)]);
        }
      }
    }
  }
  return variants;
}

function directScore(name: string[], query: string[]): number {
  const nameText = name.join(' ');
  const queryText = query.join(' ');
  if (nameText === queryText) return 100;
  if (nameText.startsWith(queryText)) return 80;
  if (query.every((q) => name.some((w) => w.startsWith(q)))) return 60;
  if (query.every((q) => nameText.includes(q))) return 40;
  // Tolerancia a typos: palabras de 4+ letras a distancia 1; las cortas deben ser prefijo.
  if (query.every((q) => (q.length >= 4 ? name.some((w) => withinOneEdit(q, w)) : name.some((w) => w.startsWith(q))))) return 20;
  return 0;
}

// Los sinónimos exigen palabra completa para no mezclar "ave" con "avena".
function synonymScore(name: string[], variant: string[]): number {
  const nameText = name.join(' ');
  const variantText = variant.join(' ');
  if (nameText === variantText) return 95;
  if (nameText.startsWith(`${variantText} `)) return 75;
  if (variant.every((q) => name.includes(q))) return 55;
  return 0;
}

export function scoreFood(name: string, query: string[], variants: string[][] = synonymVariants(query)): number {
  if (!query.length) return 0;
  const words = normalizeWords(name);
  return Math.max(directScore(words, query), ...variants.map((variant) => synonymScore(words, variant)));
}

type SearchableFood = { name: string; synonyms?: readonly string[] };
// The catalog is immutable during an app session. Cache normalization, not results or user queries.
const normalized = new WeakMap<SearchableFood, { name: string; synonyms: readonly string[] | undefined; words: string[]; aliases: string[][] }>();
function indexed(food: SearchableFood) {
  let value = normalized.get(food);
  if (!value || value.name !== food.name || value.synonyms !== food.synonyms) {
    value = { name: food.name, synonyms: food.synonyms, words: normalizeWords(food.name), aliases: (food.synonyms ?? []).map(normalizeWords) };
    normalized.set(food, value);
  }
  return value;
}

export function searchFoods<T extends SearchableFood>(foods: readonly T[], query: string, limit = DEFAULT_SEARCH_LIMIT): T[] {
  const words = normalizeWords(query);
  if (!words.length || limit <= 0) return [];
  const variants = synonymVariants(words);
  return foods
    .map((food) => {
      const entry = indexed(food);
      // A displayed name exact/prefix match outranks every alias. Aliases still accept word order differences.
      const nameScore = directScore(entry.words, words);
      const synonym = Math.max(0, ...variants.map((variant) => synonymScore(entry.words, variant)));
      const alias = Math.max(0, ...entry.aliases.map((a) => directScore(a, words)));
      return { food, score: Math.max(nameScore, Math.min(70, synonym), Math.min(65, alias)) };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.food.name.length - b.food.name.length || a.food.name.localeCompare(b.food.name, 'es'))
    .slice(0, limit)
    .map((item) => item.food);
}
