// Direcciones de las chispas de una celebración, repartidas en círculo desde arriba.
export function sparkVectors(count: number, distance: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
  });
}
