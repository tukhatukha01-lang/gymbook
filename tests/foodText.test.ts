import { describe, it, expect } from 'vitest';
import { parseFoodText } from '../src/domain/foodText';
import { CURATED_FOODS } from '../src/data/foods';

describe('parseFoodText', () => {
  it('2 яйца → 110 г', () => {
    const r = parseFoodText('2 яйца', CURATED_FOODS);
    expect(r).toHaveLength(1);
    expect(r[0].food?.n).toBe('Яйцо куриное');
    expect(r[0].grams).toBe(110);
  });

  it('100г гречки → 100 г', () => {
    const r = parseFoodText('100г гречки', CURATED_FOODS);
    expect(r[0].food?.n).toBe('Гречка отварная');
    expect(r[0].grams).toBe(100);
  });

  it('1 банан → 120 г', () => {
    const r = parseFoodText('1 банан', CURATED_FOODS);
    expect(r[0].food?.n).toBe('Банан');
    expect(r[0].grams).toBe(120);
  });

  it('200 мл молока → 200 г', () => {
    const r = parseFoodText('200 мл молока', CURATED_FOODS);
    expect(r[0].food?.n).toBe('Молоко 2,5%');
    expect(r[0].grams).toBe(200);
  });

  it('2 яйца и тост с маслом → 3 продукта', () => {
    const r = parseFoodText('2 яйца и тост с маслом', CURATED_FOODS);
    expect(r.map((x) => x.food?.n)).toEqual(['Яйцо куриное', 'Хлеб белый', 'Сливочное масло']);
  });

  it('150 куриной грудки (склонение) → Куриная грудка', () => {
    const r = parseFoodText('150 куриной грудки', CURATED_FOODS);
    expect(r[0].food?.n).toBe('Куриная грудка (готовая)');
    expect(r[0].grams).toBe(150);
  });

  it('неизвестное → food null и 100 г по умолчанию', () => {
    const r = parseFoodText('что-то непонятное', CURATED_FOODS);
    expect(r[0].food).toBeNull();
    expect(r[0].grams).toBe(100);
  });
});
