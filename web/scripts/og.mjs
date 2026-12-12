// Genera public/og.png (1200×630) para compartir enlaces. Se ejecuta a mano y se versiona el PNG.
// Uso: node web/scripts/og.mjs
import sharp from 'sharp';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#22332A"/>
  <rect width="400" height="12" fill="#E3C766"/><rect x="400" width="400" height="12" fill="#C98B52"/><rect x="800" width="400" height="12" fill="#4F7A57"/>
  <text x="80" y="200" font-family="Arial Narrow, Arial, sans-serif" font-weight="800" font-size="44" letter-spacing="6" fill="#E3C766">STRONGERFIT</text>
  <text x="80" y="330" font-family="Arial Narrow, Arial, sans-serif" font-weight="800" font-size="110" fill="#F5F0E4">MÁS FUERTE</text>
  <text x="80" y="440" font-family="Arial Narrow, Arial, sans-serif" font-weight="800" font-size="110" fill="#E3C766">CADA SEMANA.</text>
  <text x="80" y="530" font-family="Arial, sans-serif" font-size="34" fill="#F5F0E4">Rutinas, comidas y progreso en una sola app.</text>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile(new URL('../public/og.png', import.meta.url).pathname);
console.log('og.png generado');
