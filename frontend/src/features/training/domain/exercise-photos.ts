// Lógica pura de las fotos de ejercicios (sin React ni require de imágenes, para poder probarla).
export type PhotoFrames = readonly [number, number];

// Devuelve las dos fotos (inicial y final) de un ejercicio, o undefined si no tiene.
export function framesFor(images: Partial<Record<string, PhotoFrames>>, exerciseId: string): PhotoFrames | undefined {
  return images[exerciseId];
}

// Texto accesible de la foto.
export function photoLabel(name: string): string {
  return `Foto: ${name}, posición inicial y final`;
}
