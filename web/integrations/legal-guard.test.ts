import { describe, expect, it } from 'vitest';
import { checkBuild, type BuiltPage } from './legal-guard';

const longText = 'Texto legal completo. '.repeat(40); // > 500 caracteres
const legal = (path: string, body = longText): BuiltPage => ({ path, html: `<html><body><main><h1>T</h1><p>${body}</p></main></body></html>` });
const ok = [legal('privacidad.html'), legal('terminos.html'), { path: 'index.html', html: '<main>Hola</main>' }];

describe('checkBuild', () => {
  it('acepta un build completo sin borradores', () => {
    expect(checkBuild(ok, { allowDrafts: false })).toEqual([]);
  });

  it.each(['[FECHA DE PUBLICACIÓN]', '[REGIÓN DE SUPABASE]', '[PLAZO DE RETENCIÓN]', '[DEFINIR: edad]', 'alguien@gmail.com'])(
    'rechaza "%s" salvo con allowDrafts',
    (needle) => {
      const pages = [...ok, { path: 'contacto.html', html: `<main>${needle}</main>` }];
      expect(checkBuild(pages, { allowDrafts: false }).join('\n')).toContain('contacto.html');
      expect(checkBuild(pages, { allowDrafts: true })).toEqual([]);
    },
  );

  it('rechaza siempre una página legal vacía o faltante', () => {
    const empty = [legal('privacidad.html', 'corto'), legal('terminos.html')];
    expect(checkBuild(empty, { allowDrafts: true }).join('\n')).toContain('privacidad.html');
    const missing = [legal('privacidad.html')];
    expect(checkBuild(missing, { allowDrafts: true }).join('\n')).toContain('terminos.html');
  });

  it('cuenta solo el texto dentro de <main>, sin etiquetas', () => {
    const padded = { path: 'terminos.html', html: `<header>${longText}</header><main><p>corto</p></main>` };
    expect(checkBuild([legal('privacidad.html'), padded], { allowDrafts: true }).join('\n')).toContain('terminos.html');
  });
});
