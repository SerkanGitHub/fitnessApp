/**
 * Generate branded source assets for @capacitor/assets.
 * Run with: node scripts/generate-assets.cjs
 */
const sharp = require('sharp');
const { mkdirSync } = require('fs');

const LOGO_SIZE = 1024;
const SPLASH_SIZE = 2732;
const BRAND_PRIMARY = '#c4563a';
const DARK_BG = '#0f1f17';

function makeSvg(width, height, bgColor, textColor, fontSize) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${bgColor}"/>
  <text x="${width / 2}" y="${height / 2}" text-anchor="middle" dominant-baseline="central"
    font-family="system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif"
    font-weight="800" font-size="${fontSize}" letter-spacing="${fontSize * 0.08}"
    fill="${textColor}">CT</text>
</svg>`;
}

async function main() {
  mkdirSync('assets', { recursive: true });

  const logoSvg = makeSvg(LOGO_SIZE, LOGO_SIZE, BRAND_PRIMARY, '#ffffff', 420);
  await sharp(Buffer.from(logoSvg)).resize(LOGO_SIZE, LOGO_SIZE).png().toFile('assets/logo.png');
  console.log('✓ assets/logo.png');

  const splashSvg = makeSvg(SPLASH_SIZE, SPLASH_SIZE, '#ffffff', BRAND_PRIMARY, 320);
  await sharp(Buffer.from(splashSvg)).resize(SPLASH_SIZE, SPLASH_SIZE).png().toFile('assets/splash.png');
  console.log('✓ assets/splash.png');

  const splashDarkSvg = makeSvg(SPLASH_SIZE, SPLASH_SIZE, DARK_BG, '#ffffff', 320);
  await sharp(Buffer.from(splashDarkSvg)).resize(SPLASH_SIZE, SPLASH_SIZE).png().toFile('assets/splash-dark.png');
  console.log('✓ assets/splash-dark.png');
}

main().catch((e) => { console.error(e); process.exit(1); });
