import { useDisciplineStore } from '../store/disciplineStore';
import { saveDisciplineScore } from '../services/disciplineService';

jest.mock('../services/disciplineService', () => ({
  saveDisciplineScore: jest.fn(() => Promise.resolve()),
}));

const save = jest.mocked(saveDisciplineScore);
const store = () => useDisciplineStore.getState();

beforeEach(() => {
  store().resetDay();
  save.mockClear();
});

describe('discipline score', () => {
  it('starts the day at zero', () => {
    expect(store().score).toBe(0);
  });

  it('weights each daily habit', () => {
    store().setWorkoutDone(true);
    expect(store().score).toBe(25);

    store().setProteinHit(true);
    expect(store().score).toBe(45);

    store().setCalorieHit(true);
    expect(store().score).toBe(60);

    store().setWaterGoalHit(true);
    store().setSleepLogged(true);
    store().setCardioLogged(true);
    expect(store().score).toBe(85);
  });

  it('gives partial credit per supplement and toggles them off again', () => {
    store().markSupplementTaken('creatine');
    store().markSupplementTaken('omega3');
    expect(store().supplementsTaken).toEqual(['creatine', 'omega3']);
    expect(store().score).toBe(5); // 2 of 6 supplements × 15

    store().markSupplementTaken('creatine');
    expect(store().supplementsTaken).toEqual(['omega3']);
    expect(store().score).toBe(3); // 2.5 rounded
  });

  it('reaches exactly 100 when everything is done', () => {
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) store().markSupplementTaken(id);
    store().setWorkoutDone(true);
    store().setProteinHit(true);
    store().setCalorieHit(true);
    store().setWaterGoalHit(true);
    store().setSleepLogged(true);
    store().setCardioLogged(true);

    expect(store().score).toBe(100);
  });

  it('never goes above 100 even with extra supplements', () => {
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) store().markSupplementTaken(id);
    store().setWorkoutDone(true);
    store().setProteinHit(true);
    store().setCalorieHit(true);
    store().setWaterGoalHit(true);
    store().setSleepLogged(true);
    store().setCardioLogged(true);

    expect(store().score).toBe(100);
  });

  it('saves the new score and flags to SQLite on every change', () => {
    store().setWorkoutDone(true);
    store().setWaterGoalHit(true);

    expect(save).toHaveBeenLastCalledWith(35, {
      workoutDone: true,
      proteinHit: false,
      calorieHit: false,
      waterHit: true,
      sleepLogged: false,
      cardioLogged: false,
    });
  });

  it('keeps working when saving fails', async () => {
    save.mockRejectedValueOnce(new Error('disk full'));

    expect(() => store().setWorkoutDone(true)).not.toThrow();
    await Promise.resolve();
    expect(store().score).toBe(25);
  });

  it('restores flags from storage without writing them back', () => {
    store().hydrateFlags({
      workoutDone: true,
      proteinHit: true,
      calorieHit: false,
      waterHit: true,
      sleepLogged: false,
      cardioLogged: false,
      score: 0,
    });

    expect(store().score).toBe(55);
    expect(store().waterGoalHit).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });

  it('clears everything on resetDay', () => {
    store().setWorkoutDone(true);
    store().markSupplementTaken('creatine');

    store().resetDay();

    expect(store()).toMatchObject({
      workoutDone: false,
      supplementsTaken: [],
      score: 0,
    });
  });
});
