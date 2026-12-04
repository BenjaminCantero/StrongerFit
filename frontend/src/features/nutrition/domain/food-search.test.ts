import { describe, expect, it } from 'vitest';
import { normalizeWords, searchFoods } from './food-search';

const names = (query: string, foods: string[], limit?: number) =>
  searchFoods(foods.map((name) => ({ name })), query, limit).map((food) => food.name);

describe('searchFoods', () => {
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
    expect(names('ave', ['Pollo', 'Avena'])).toEqual(['Pollo', 'Avena']);
    expect(names('porotos verdes', ['Judías verdes', 'Poroto negro'])).toEqual(['Judías verdes']);
    expect(names('pan', ['Marraqueta', 'Atún'])).toEqual(['Marraqueta']);
  });

  it('respeta el límite', () => {
    const foods = Array.from({ length: 50 }, (_, i) => `Arroz ${i}`);
    expect(names('arroz', foods)).toHaveLength(30);
    expect(names('arroz', foods, 5)).toHaveLength(5);
  });
});
