/** Region palettes from GDD GD-12 (starting values, tune in the vertical slice). */
export interface Palette {
  sky: string;
  foliage: string;
  stone: string;
  ink: string;
  water?: string;
  light?: string;
}

export const RIBBONBANK: Palette = {
  sky: '#E8D9BA',
  foliage: '#7E9076',
  stone: '#A89878',
  ink: '#302E34',
  water: '#9FB3AE',
};

export const VEILED_GROVE: Palette = {
  sky: '#A9B8B8',
  foliage: '#4F7473',
  stone: '#7C8588',
  ink: '#253238',
};

export const CROSSING_ABOVE: Palette = {
  sky: '#D8C7C8',
  foliage: '#89809C',
  stone: '#89809C',
  ink: '#383046',
  light: '#F5DDA2',
};
