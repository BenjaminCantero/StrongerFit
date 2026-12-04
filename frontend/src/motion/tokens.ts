// Movimiento "vivo pero ágil": duraciones cortas y un solo resorte para toda la app.
export const duration = { fast: 150, base: 250, slow: 350 } as const;
export const spring = { damping: 18, stiffness: 260, mass: 0.6 } as const;
export const PRESS_SCALE = 0.97;
export const STAGGER_STEP = 40;
export const STAGGER_MAX = 8;
export const ENTER_OFFSET = 8;
