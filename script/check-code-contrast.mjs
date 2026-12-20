#!/usr/bin/env node
// Guard: every Shiki token colour in the built HTML must meet WCAG AA
// against its code background. Backgrounds mirror --code-bg in
// src/styles/global.css (light: #f3f2e9, dark: #141610).
// This catches stale rendered-markdown caches silently bypassing
// src/plugins/code-contrast.ts — plugin changes do not always
// invalidate Astro's cached content rendering.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const BACKGROUNDS = { light: '#f3f2e9', dark: '#141610' };
const distDir = join(process.cwd(), 'dist');

function luminance(hex) {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(first, second) {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

async function htmlFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await htmlFiles(path)));
    else if (entry.name.endsWith('.html')) files.push(path);
  }
  return files;
}

let checked = 0;
const failures = [];

for (const file of await htmlFiles(distDir)) {
  const html = await readFile(file, 'utf8');
  for (const [, style] of html.matchAll(/style="([^"]+)"/g)) {
    if (!style.includes('--shiki-dark')) continue;
    for (const declaration of style.split(';')) {
      const match = declaration.match(/^\s*(color|--shiki-dark):\s*(#[0-9a-fA-F]{6})\s*$/);
      if (!match) continue;
      const [, property, color] = match;
      const theme = property === 'color' ? 'light' : 'dark';
      const ratio = contrastRatio(color, BACKGROUNDS[theme]);
      checked += 1;
      if (ratio < 4.5) {
        failures.push(`${file.replace(`${distDir}/`, '')}: ${property} ${color} on ${theme} bg ${BACKGROUNDS[theme]} = ${ratio.toFixed(2)}:1`);
      }
    }
  }
}

if (failures.length > 0) {
  console.error(`Code contrast check failed (${failures.length} of ${checked}):`);
  for (const failure of failures.slice(0, 20)) console.error(`  ${failure}`);
  console.error('Hint: clear stale caches, rebuild, and re-check (rm -rf .astro node_modules/.astro dist).');
  process.exit(1);
}

console.log(`Code contrast check passed (${checked} token colours ≥ 4.5:1).`);
