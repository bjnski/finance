import { useContext } from 'react';
import { Ctx } from '@/context/householdDataContext';
import { categoryStyle, type CategoryStyle } from './categoryStyle';

/**
 * Looks up a category's icon and colour by name: the household's own pick
 * where it made one, else the look the name gives. Outside a household (sign
 * in, tests of a single part) every look comes from the name.
 */
export function useCategoryStyle(): (name: string) => CategoryStyle {
  return useContext(Ctx)?.categoryStyleOf ?? categoryStyle;
}
