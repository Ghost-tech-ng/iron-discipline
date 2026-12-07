import { useNutritionStore } from '../store/nutritionStore';
import { useDisciplineStore } from '../store/disciplineStore';
import { USER_TARGETS } from '../constants/nutrition';
import type { FoodItem, MealEntry } from '../types';

jest.mock('../services/disciplineService', () => ({
  saveDisciplineScore: jest.fn(() => Promise.resolve()),
}));

const nutrition = () => useNutritionStore.getState();
const discipline = () => useDisciplineStore.getState();

const chicken: FoodItem = {
  id: 'chicken',
  name: 'Chicken breast',
  calories: 165,
  protein: 31,
  carbs: 0,
  fat: 3.6,
  servingSize: '100g',
};

const rice: FoodItem = {
  id: 'rice',
  name: 'White rice',
  calories: 130,
  protein: 2.7,
  carbs: 28,
  fat: 0.3,
  servingSize: '100g',
};

function meal(id: string, foodItem: FoodItem, quantity: number): MealEntry {
  return { id, date: '2026-01-01', category: 'lunch', foodItem, quantity };
}

beforeEach(() => {
  nutrition().resetDay('2026-01-01');
  discipline().resetDay();
});

describe('nutrition totals', () => {
  it('adds macros scaled by quantity', () => {
    nutrition().addMeal(meal('m1', chicken, 2));
    nutrition().addMeal(meal('m2', rice, 1.5));

    expect(nutrition().today).toMatchObject({
      calories: 165 * 2 + 130 * 1.5,
      protein: 31 * 2 + 2.7 * 1.5,
      carbs: 28 * 1.5,
    });
    expect(nutrition().today.entries).toHaveLength(2);
  });

  it('subtracts a removed meal', () => {
    nutrition().addMeal(meal('m1', chicken, 2));
    nutrition().addMeal(meal('m2', rice, 1));

    nutrition().removeMeal('m1');

    expect(nutrition().today.calories).toBeCloseTo(130);
    expect(nutrition().today.entries.map((e) => e.id)).toEqual(['m2']);
  });

  it('ignores removing a meal that is not logged', () => {
    nutrition().addMeal(meal('m1', chicken, 1));
    const before = nutrition().today;

    nutrition().removeMeal('missing');

    expect(nutrition().today).toBe(before);
  });

  it('rounds the totals for display', () => {
    nutrition().addMeal(meal('m1', rice, 1.5));

    expect(nutrition().getTotals()).toEqual({
      calories: 195,
      protein: 4,
      carbs: 42,
      fat: 0,
    });
  });

  it('accumulates water and resets it with the day', () => {
    nutrition().addWater(500);
    nutrition().addWater(250);
    expect(nutrition().waterMl).toBe(750);

    nutrition().resetDay('2026-01-02');
    expect(nutrition().waterMl).toBe(0);
    expect(nutrition().today.date).toBe('2026-01-02');
  });
});

describe('nutrition drives the discipline flags', () => {
  const servingsFor = (target: number, perServing: number) => Math.ceil(target / perServing);

  it('marks protein hit once the daily protein target is reached', () => {
    nutrition().addMeal(
      meal('m1', chicken, servingsFor(USER_TARGETS.protein, chicken.protein) - 1)
    );
    expect(discipline().proteinHit).toBe(false);

    nutrition().addMeal(meal('m2', chicken, 1));
    expect(discipline().proteinHit).toBe(true);
  });

  it('marks calories hit at 90% of the calorie target and unmarks it on removal', () => {
    const servings = servingsFor(USER_TARGETS.calories * 0.9, rice.calories);
    nutrition().addMeal(meal('m1', rice, servings));
    expect(discipline().calorieHit).toBe(true);

    nutrition().removeMeal('m1');
    expect(discipline().calorieHit).toBe(false);
  });

  it('recomputes totals and flags when today is loaded from storage', () => {
    const servings = servingsFor(USER_TARGETS.protein, chicken.protein);

    nutrition().hydrateToday([meal('m1', chicken, servings)], 1200);

    expect(nutrition().today.protein).toBe(chicken.protein * servings);
    expect(nutrition().waterMl).toBe(1200);
    expect(discipline().proteinHit).toBe(true);
  });
});
