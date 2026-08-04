import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function classicScript() {
  return {
    name: 'french-classic-script',
    enforce: 'post',
    closeBundle() {
      const file = path.resolve(__dirname, 'dist', 'index.html');
      if (!fs.existsSync(file)) return;
      let html = fs.readFileSync(file, 'utf-8');
      // The bundle is already a classic IIFE — a module script is blocked under
      // file:// in Chrome/Edge (CORS), causing a blank page on other devices.
      html = html.replace('<script type="module" crossorigin>', '<script>');
      // Vite hoists the entry script into <head>; a classic script there runs
      // before <body> exists, so every top-level DOM binding (btnNext.onclick
      // etc.) is skipped. Relocate the inlined script to the end of <body> so
      // it executes after the shell is parsed.
      const scriptMatch = html.match(/<script>[\s\S]*?<\/script>/);
      if (scriptMatch) {
        html = html.replace(scriptMatch[0], '');
        html = html.replace('</body>', scriptMatch[0] + '\n</body>');
      }
      fs.writeFileSync(file, html, 'utf-8');
    },
  };
}

export default defineConfig({
  root: 'src',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2015',
    cssTarget: 'es2015',
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
      },
    },
  },
  plugins: [viteSingleFile(), classicScript()],
});
