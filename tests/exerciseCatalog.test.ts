import { describe, it, expect } from 'vitest';
import { searchCatalog, type CatalogExercise } from '../src/domain/exerciseCatalog';

const cat: CatalogExercise[] = [
  { id: 'a', name: 'Barbell Bench Press', eq: 'bar', eqRu: 'штанга', prim: ['Грудь'], sec: [], level: 'Средний', cat: 'Сила', steps: [], img: null },
  { id: 'b', name: 'Dumbbell Curl', eq: 'db', eqRu: 'гантели', prim: ['Бицепс'], sec: [], level: 'Новичок', cat: 'Сила', steps: [], img: null },
  { id: 'c', name: 'Push-Up', eq: 'bw', eqRu: 'свой вес', prim: ['Грудь', 'Трицепс'], sec: [], level: 'Новичок', cat: 'Сила', steps: [], img: null },
];

describe('searchCatalog', () => {
  it('находит по началу названия', () => {
    expect(searchCatalog('barbell', cat)[0].id).toBe('a');
  });

  it('находит по мышце', () => {
    expect(searchCatalog('бицепс', cat).map((x) => x.id)).toContain('b');
  });

  it('пустой запрос возвращает первые N', () => {
    expect(searchCatalog('', cat, 2).length).toBe(2);
  });
});