export type ApiConfig = {
  basePath?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  // Solo en el servidor: caché y presupuesto global de Open Food Facts.
  supabaseServiceRoleKey?: string;
  allowedOrigins?: string[];
};

export function readConfig(get: (key: string) => string | undefined): ApiConfig {
  return {
    supabaseUrl: get('SUPABASE_URL'),
    supabaseAnonKey: get('SUPABASE_ANON_KEY'),
    supabaseServiceRoleKey: get('SUPABASE_SERVICE_ROLE_KEY'),
    allowedOrigins: (get('ALLOWED_ORIGINS') ?? 'http://localhost:8081')
      .split(',').map((origin) => origin.trim()).filter(Boolean),
  };
}
