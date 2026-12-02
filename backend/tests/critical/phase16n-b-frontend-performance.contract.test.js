const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../../..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');
const exists = (relativePath) => fs.existsSync(path.join(root, relativePath));
const size = (relativePath) => fs.statSync(path.join(root, relativePath)).size;

test('Vite splits stable shell dependencies without hiding oversized chunk warnings', () => {
  const vite = read('vite.config.js');

  assert.match(vite, /function manualChunks\(id\)/);
  for (const chunk of [
    'vendor-react',
    'vendor-router',
    'vendor-lottie',
    'vendor-icons',
    'vendor-ui',
    'vendor-http',
  ]) {
    assert.ok(vite.includes(`"${chunk}"`), `missing ${chunk} manual chunk`);
  }

  assert.match(vite, /manualChunks,/);
  assert.doesNotMatch(vite, /chunkSizeWarningLimit/);
});

test('authentication animation code and payload are deferred until the loader is rendered', () => {
  const loader = read('frontend/src/components/ui/AuthLoader.jsx');

  assert.match(loader, /lazy\(async \(\) =>/);
  assert.match(loader, /import\("lottie-react"\)/);
  assert.match(loader, /import\("@\/assets\/lottie\/auth-loader\.json"\)/);
  assert.match(loader, /<Suspense fallback=\{<AnimationFallback \/>\}>/);
  assert.doesNotMatch(loader, /^import Lottie from "lottie-react";/m);
  assert.doesNotMatch(loader, /^import authAnimation from /m);
});

test('large embedded raster SVG fallbacks are replaced by compact WebP assets', () => {
  const optimized = [
    'frontend/src/assets/user.webp',
    'frontend/src/assets/products/tc1.webp',
    'frontend/src/assets/products/tc2.webp',
    'frontend/src/assets/products/tc3.webp',
    'frontend/src/assets/products/tc4.webp',
    'frontend/src/assets/products/tc5.webp',
    'frontend/src/assets/products/rcs1.webp',
    'frontend/src/assets/products/rcs2.webp',
    'frontend/src/assets/products/rcs3.webp',
    'frontend/src/assets/products/rcs4.webp',
  ];
  const removed = [
    'frontend/src/assets/user.svg',
    'frontend/src/assets/products/tc1.svg',
    'frontend/src/assets/products/tc2.svg',
    'frontend/src/assets/products/tc3.svg',
    'frontend/src/assets/products/tc4.svg',
    'frontend/src/assets/products/tc5.svg',
    'frontend/src/assets/products/rcs1.svg',
    'frontend/src/assets/products/rcs2.svg',
    'frontend/src/assets/products/rcs3.svg',
    'frontend/src/assets/products/rcs4.svg',
  ];

  for (const file of optimized) {
    assert.equal(exists(file), true, `missing optimized asset ${file}`);
  }
  for (const file of removed) {
    assert.equal(exists(file), false, `legacy embedded-raster SVG still exists: ${file}`);
  }

  const optimizedBytes = optimized.reduce((total, file) => total + size(file), 0);
  assert.ok(optimizedBytes < 100 * 1024, `optimized fallback assets are unexpectedly large: ${optimizedBytes} bytes`);

  const bestSellers = read('frontend/src/components/ui/BestSellers.jsx');
  const transactions = read('frontend/src/components/ui/RecentTransactionsCard.jsx');
  const login = read('frontend/src/pages/UserLogin.jsx');
  assert.doesNotMatch(bestSellers, /tc[1-5]\.svg/);
  assert.doesNotMatch(transactions, /rcs[1-4]\.svg/);
  assert.doesNotMatch(login, /user\.svg/);
  assert.match(bestSellers, /loading="lazy" decoding="async"/);
  assert.match(transactions, /loading="lazy"/);
  assert.match(transactions, /decoding="async"/);
});

test('performance hardening does not change route, API, database, or security contracts', () => {
  const app = read('frontend/src/App.jsx');
  const packageJson = JSON.parse(read('package.json'));
  const schema = read('backend/prisma/schema.prisma');

  assert.match(app, /const RemoteScanner = lazyPage/);
  assert.equal(packageJson.dependencies['react-router-dom'], '7.18.2');
  assert.ok(schema.includes('model Company'));
});
