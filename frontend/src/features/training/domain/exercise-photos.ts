// Lógica pura de las fotos de ejercicios (sin React ni require de imágenes, para poder probarla).
export type PhotoFrames = readonly [number, number];
// Fotos de un ejercicio: dos fotogramas (inicial y final) y una miniatura cuadrada ligera.
export type ExercisePhotos = { frames: PhotoFrames; thumb: number };

// Devuelve las fotos de un ejercicio, o undefined si no tiene.
export function photosFor(images: Partial<Record<string, ExercisePhotos>>, exerciseId: string): ExercisePhotos | undefined {
  return images[exerciseId];
}

// Fuente de imagen según el tamaño: `sm` usa la miniatura; `lg`, los dos fotogramas completos.
export function sourceFor(photos: ExercisePhotos, size: 'lg' | 'sm'): number | PhotoFrames {
  return size === 'sm' ? photos.thumb : photos.frames;
}

// Texto accesible de la foto.
export function photoLabel(name: string): string {
  return `Foto: ${name}, posición inicial y final`;
}
