import { describe, expect, it } from 'vitest';
import { normalizeWords, searchFoods } from './food-search';
import { foodsCatalog } from '../data/foods.catalog';
import { foodCategory } from './food-entry';

const names = (query: string, foods: string[], limit?: number) =>
  searchFoods(foods.map((name) => ({ name })), query, limit).map((food) => food.name);

describe('searchFoods', () => {
  it('encuentra recetas chilenas por nombre, acentos y aliases conservando el ranking', () => {
    for (const [query, id] of [
      ['pastel de choclo', 'cl-pastel-choclo'], ['completo', 'cl-completo-italiano'],
      ['chacarero', 'cl-chacarero'], ['porotos con riendas', 'cl-porotos-riendas'],
      ['cazuela de pollo', 'cl-cazuela-pollo'], ['pan batido con palta', 'cl-marraqueta-palta'],
      ['charquican', 'cl-charquican'], ['sopaipillas', 'cl-sopaipillas'],
      ['pure de papas', 'usda-168555'], ['arroz con leche', 'fndds-2705685'],
      ['barros luco', 'fndds-2706960'], ['tallarines con salsa de pino', 'fndds-2708838'],
    ]) expect(searchFoods(foodsCatalog, query!)[0]?.id, query).toBe(id);
    expect(searchFoods(foodsCatalog, 'porotos').some((food) => food.id === 'cl-porotos-granados')).toBe(true);
    expect(searchFoods(foodsCatalog, 'hot dog')[0]?.name).toMatch(/^Hot dog/);
  });
  it('normaliza acentos, mayúsculas, espacios y plurales simples', () => {
    expect(normalizeWords('  LIMONES  Pláno ')).toEqual(['limon', 'plano']);
    expect(normalizeWords('papas')).toEqual(['papa']);
  });

  it('devuelve vacío con consulta vacía', () => {
    expect(names('   ', ['Pollo'])).toEqual([]);
  });

  it('ordena exacto, prefijo, palabra y contiene; desempata por largo y alfabeto', () => {
    const foods = ['Pollo asado con salsa', 'Pechuga de pollo', 'Pollo', 'Pollo asado', 'Pera'];
    expect(names('pollo', foods)).toEqual(['Pollo', 'Pollo asado', 'Pollo asado con salsa', 'Pechuga de pollo']);
  });

  it('tolera un typo en palabras de 4+ letras', () => {
    expect(names('merluzsa', ['Merluza', 'Atún'])).toEqual(['Merluza']);
    expect(names('pollo', ['Pera'])).toEqual([]);
    expect(names('plalta', ['Palta'])).toEqual(['Palta']);
    expect(names('pnaa', ['Pana', 'Pan'])).toEqual(['Pana']);
  });

  it('usa sinónimos en ambos sentidos sin confundir palabras parciales', () => {
    expect(names('aguacate', ['Palta', 'Avena'])).toEqual(['Palta']);
    expect(names('palta', ['Aguacate Hass'])).toEqual(['Aguacate Hass']);
    expect(names('ave', ['Pollo', 'Avena'])).toEqual(['Avena', 'Pollo']); // displayed prefix first
    expect(names('porotos verdes', ['Judías verdes', 'Poroto negro'])).toEqual(['Judías verdes']);
    expect(names('pan', ['Marraqueta', 'Atún'])).toEqual(['Marraqueta']);
  });

  it('respeta el límite', () => {
    const foods = Array.from({ length: 50 }, (_, i) => `Arroz ${i}`);
    expect(names('arroz', foods)).toHaveLength(30);
    expect(names('arroz', foods, 5)).toHaveLength(5);
  });

  it('busca el catálogo ampliado por nombre y sinónimos chilenos', () => {
    expect(searchFoods(foodsCatalog, 'aguacate')[0]?.name).toMatch(/Palta/);
    expect(searchFoods(foodsCatalog, 'cafe con leche')[0]?.name).toBe('Café con leche');
    expect(searchFoods(foodsCatalog, 'sandwich queso').some((food) => food.name === 'Sándwich de queso')).toBe(true);
    expect(searchFoods(foodsCatalog, 'completo')[0]?.name).toBe('Completo italiano');
    expect(searchFoods(foodsCatalog, 'cappuccino')[0]?.name).toMatch(/Capuchino/);
    expect(searchFoods(foodsCatalog, 'fresa').some((food) => food.name.includes('frutilla'))).toBe(true);
    expect(searchFoods(foodsCatalog, 'cereal con leche').some((food) => food.name.includes('Avena'))).toBe(true);
    expect(foodCategory(searchFoods(foodsCatalog, 'cafe con leche')[0]!)).toBe('beverage');
    expect(searchFoods(foodsCatalog, 'a')).toHaveLength(30);
  });

  it('prioriza nombre exacto y prefijo por sobre aliases y consulta sinónimos propios', () => {
    const foods = [{ name: 'Bebida de fruta', synonyms: ['Café'] }, { name: 'Café latte' }, { name: 'Café' },
      { name: 'Infusión de hierbas', synonyms: ['agüita de hierbas'] }];
    expect(searchFoods(foods, 'cafe').map((food) => food.name)).toEqual(['Café', 'Café latte', 'Bebida de fruta']);
    expect(searchFoods(foods, 'aguita hierbas')[0]?.name).toBe('Infusión de hierbas');
  });
});
