import { describe, expect, it } from 'vitest';
import { isLastSlide, lastSlide, nextSlide, slideFromOffset, welcomeSlides } from './welcomeSlides';

describe('welcome carousel', () => {
  const count = welcomeSlides.length;

  it('has four slides with unique ids, ending in how to start', () => {
    expect(count).toBe(4);
    expect(new Set(welcomeSlides.map((slide) => slide.id)).size).toBe(count);
    expect(welcomeSlides[count - 1].id).toBe('start');
  });

  it('advances one slide at a time and stops at the last one', () => {
    expect(nextSlide(0, count)).toBe(1);
    expect(nextSlide(count - 2, count)).toBe(count - 1);
    expect(nextSlide(count - 1, count)).toBe(count - 1);
  });

  it('skip goes to the last slide, where the actions live', () => {
    expect(lastSlide(count)).toBe(3);
    expect(isLastSlide(lastSlide(count), count)).toBe(true);
    expect(isLastSlide(0, count)).toBe(false);
  });

  it('maps scroll offset to the visible slide, clamped', () => {
    expect(slideFromOffset(0, 360, count)).toBe(0);
    expect(slideFromOffset(360 * 2 + 100, 360, count)).toBe(2);
    expect(slideFromOffset(360 * 2 + 200, 360, count)).toBe(3);
    expect(slideFromOffset(-50, 360, count)).toBe(0);
    expect(slideFromOffset(360 * 9, 360, count)).toBe(3);
    expect(slideFromOffset(500, 0, count)).toBe(0);
  });
});
