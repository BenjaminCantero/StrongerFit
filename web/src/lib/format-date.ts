// Fechas para el usuario: español de Chile y hora de Santiago, sin importar el huso del navegador.
const formatter = new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', dateStyle: 'long' });

export const formatDate = (iso: string) => formatter.format(new Date(iso));
