import { describe, it, expect } from 'vitest';
import { searchProducts, type CatalogProduct } from '../src/domain/productCatalog';

const cat: CatalogProduct[] = [
  { id: '3017620422003', name: 'Nutella', brand: 'Ferrero', kcal: 539, p: 6.3, f: 30.9, c: 57.5, fiber: 0, img: null, cat: null },
  { id: '5449000000996', name: 'Coca-Cola', brand: 'Coca-Cola', kcal: 42, p: 0, f: 0, c: 10.6, fiber: null, img: null, cat: null },
  { id: '7622210449283', name: 'Prince', brand: 'LU', kcal: 467, p: 6, f: 17, c: 69, fiber: 4, img: null, cat: null },
];

describe('searchProducts', () => {
  it('находит по названию', () => {
    expect(searchProducts('nutella', cat)[0].id).toBe('3017620422003');
  });

  it('находит по бренду', () => {
    expect(searchProducts('ferrero', cat)[0].id).toBe('3017620422003');
  });

  it('цифровой запрос — по штрихкоду', () => {
    expect(searchProducts('5449000000996', cat)[0].name).toBe('Coca-Cola');
  });

  it('пустой запрос возвращает первые N', () => {
    expect(searchProducts('', cat, 2).length).toBe(2);
  });
});