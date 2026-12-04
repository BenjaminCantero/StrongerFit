import { readValue, writeValue } from '../../storage/keyValue';

// Marca por dispositivo de que el usuario ya vio la bienvenida de Alimentación.
export const WELCOME_KEY = 'nutrition.welcomeSeen';

export async function hasSeenWelcome(): Promise<boolean> {
  return (await readValue(WELCOME_KEY)) === '1';
}

export async function markWelcomeSeen(): Promise<void> {
  await writeValue(WELCOME_KEY, '1');
}
