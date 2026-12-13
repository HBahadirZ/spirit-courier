import type { ChapterDef, ThemeId } from './types';
import type { Palette } from './palettes';
import { CROSSING_ABOVE, RIBBONBANK, VEILED_GROVE } from './palettes';
import { CHAPTER_1 } from './chapter1';
import { CHAPTER_2 } from './chapter2';
import { CHAPTER_3 } from './chapter3';

/** Route order (beat sheet): Ribbonbank → Veiled Grove → Crossing Above. */
export const CHAPTERS: Record<string, ChapterDef> = {
  [CHAPTER_1.id]: CHAPTER_1,
  [CHAPTER_2.id]: CHAPTER_2,
  [CHAPTER_3.id]: CHAPTER_3,
};

export const FIRST_CHAPTER = CHAPTER_1.id;

export const THEME_PALETTE: Record<ThemeId, Palette> = {
  ribbonbank: RIBBONBANK,
  grove: VEILED_GROVE,
  crossing: CROSSING_ABOVE,
};

export function chapterById(id: string): ChapterDef {
  return CHAPTERS[id] ?? CHAPTERS[FIRST_CHAPTER];
}
