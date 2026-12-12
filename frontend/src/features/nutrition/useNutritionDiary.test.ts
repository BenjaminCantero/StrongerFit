import { beforeEach, expect, it, vi } from 'vitest';
import { useNutritionDiary } from './useNutritionDiary';

const { logs, plan } = vi.hoisted(() => ({ logs: vi.fn(), plan: vi.fn() }));
vi.mock('react', () => ({ useMemo: (read: () => unknown) => read() }));
vi.mock('zustand', () => ({ useStore: (store: { getState: () => unknown }) => store.getState() }));
vi.mock('./useNutrition', () => ({ useFoodLogs: logs, useNutritionPlan: plan }));
vi.mock('../dev/previewMode', () => ({ usePreviewMode: () => false }));
vi.mock('../dev/devPreview', () => ({ devPreview: () => null }));

const error = new Error('service unavailable');
const targets = { kcal: 2000, protein: 100, carbs: 250, fat: 60 };
beforeEach(() => {
  logs.mockReturnValue({ isSuccess: true, data: [{ id: 1, name: 'Persistida' }], error: null });
  plan.mockReturnValue({ isSuccess: true, data: { result: targets }, error: null });
});

it('a failed target query does not hide persisted food', () => {
  plan.mockReturnValue({ isSuccess: false, data: undefined, error });
  expect(useNutritionDiary()).toMatchObject({ entries: [{ id: 1, name: 'Persistida' }], targets: null, readError: error });
});

it('a failed diary query does not disable meal plans with a valid saved target', () => {
  logs.mockReturnValue({ isSuccess: false, data: undefined, error });
  expect(useNutritionDiary()).toMatchObject({ entries: [], targets, readError: error });
});

it('deduplicates today and the selected date instead of counting each meal twice', () => {
  expect(useNutritionDiary()).toMatchObject({ entries: [{ id: 1, name: 'Persistida' }], targets, readError: null });
});
