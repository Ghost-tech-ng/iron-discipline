import { useShoppingListStore } from '../store/shoppingListStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const list = () => useShoppingListStore.getState();

beforeEach(() => {
  list().resetWeek();
});

describe('shopping list', () => {
  it('starts the week with nothing checked', () => {
    expect(list().checkedCount()).toBe(0);
    expect(list().totalCount()).toBeGreaterThan(0);
  });

  it('toggles a single item in a single section', () => {
    list().toggleItem('protein_priority', 'eggs');

    expect(list().checkedCount()).toBe(1);
    const eggs = list()
      .sections.find((s) => s.id === 'protein_priority')
      ?.items.find((i) => i.id === 'eggs');
    expect(eggs?.checked).toBe(true);

    list().toggleItem('protein_priority', 'eggs');
    expect(list().checkedCount()).toBe(0);
  });

  it('does nothing for an item id in the wrong section', () => {
    list().toggleItem('carbs_keep', 'eggs');

    expect(list().checkedCount()).toBe(0);
  });

  it('unchecks everything on resetWeek', () => {
    list().toggleItem('protein_priority', 'whey');
    list().toggleItem('carbs_keep', 'oats');

    list().resetWeek();

    expect(list().checkedCount()).toBe(0);
  });
});
