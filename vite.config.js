import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const COROQ_FONT_CSS = `<style id="coroq-fonts">
@font-face{font-family:"Archivo Variable";font-style:normal;font-display:swap;font-weight:100 900;font-stretch:62% 125%;src:url("./fonts/archivo-latin-ext.woff2") format("woff2-variations");unicode-range:U+100-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+304,U+308,U+329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"Archivo Variable";font-style:normal;font-display:swap;font-weight:100 900;font-stretch:62% 125%;src:url("./fonts/archivo-latin.woff2") format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"Inter Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url("./fonts/inter-latin-ext.woff2") format("woff2-variations");unicode-range:U+100-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+304,U+308,U+329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"Inter Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url("./fonts/inter-latin.woff2") format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"IBM Plex Mono";font-style:normal;font-display:swap;font-weight:400;src:url("./fonts/ibm-plex-mono-latin-ext-400.woff2") format("woff2");unicode-range:U+100-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+304,U+308,U+329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"IBM Plex Mono";font-style:normal;font-display:swap;font-weight:400;src:url("./fonts/ibm-plex-mono-latin-400.woff2") format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"IBM Plex Mono";font-style:normal;font-display:swap;font-weight:500;src:url("./fonts/ibm-plex-mono-latin-ext-500.woff2") format("woff2");unicode-range:U+100-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+304,U+308,U+329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"IBM Plex Mono";font-style:normal;font-display:swap;font-weight:500;src:url("./fonts/ibm-plex-mono-latin-500.woff2") format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-display:swap;font-weight:400;src:url("./fonts/ibm-plex-sans-latin-400.woff2") format("woff2")}
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-display:swap;font-weight:500;src:url("./fonts/ibm-plex-sans-latin-500.woff2") format("woff2")}
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-display:swap;font-weight:600;src:url("./fonts/ibm-plex-sans-latin-600.woff2") format("woff2")}
:root{--scene-hero-image:url("./scene/classic-hero@1x.webp");--scene-hero-tall:url("./scene/tall-hero@2x.webp")}
@supports (background-image:image-set(url("./scene/classic-hero@1x.avif") type("image/avif") 1x)){
  :root{--scene-hero-image:image-set(url("./scene/classic-hero@1x.avif") type("image/avif") 1x,url("./scene/classic-hero@1x.webp") type("image/webp") 1x)}
}
</style>`;

const MIME = {
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function coroqStaticAndBuild() {
  return {
    name: 'french-coroq-static-and-build',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = (req.url || '/').split('?')[0];
        if (/^\/(audio|fonts|scene)\//.test(rawUrl)) {
          const decoded = decodeURIComponent(rawUrl);
          const filePath = path.resolve(__dirname, '.' + decoded);
          if (!filePath.startsWith(__dirname + path.sep) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
            return next();
          }
          const ext = path.extname(filePath).toLowerCase();
          const stat = fs.statSync(filePath);
          res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
          if (ext === '.mp3') {
            res.setHeader('Accept-Ranges', 'bytes');
            const range = req.headers.range;
            if (range) {
              const m = /^bytes=(\d*)-(\d*)$/.exec(range);
              if (m) {
                const start = m[1] ? parseInt(m[1], 10) : 0;
                const end = m[2] ? parseInt(m[2], 10) : stat.size - 1;
                res.statusCode = 206;
                res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
                res.setHeader('Content-Length', end - start + 1);
                fs.createReadStream(filePath, { start, end }).pipe(res);
                return;
              }
            }
          }
          res.setHeader('Content-Length', stat.size);
          fs.createReadStream(filePath).pipe(res);
          return;
        }
        next();
      });
    },
    transformIndexHtml(html) {
      if (html.includes('id="coroq-fonts"')) return html;
      return html.replace('</head>', () => COROQ_FONT_CSS + '\n</head>');
    },
    closeBundle() {
      const distFile = path.resolve(__dirname, 'dist', 'index.html');
      if (!fs.existsSync(distFile)) return;
      let html = fs.readFileSync(distFile, 'utf-8');

      // Inject @font-face & scene image URLs without Rollup trying to resolve ./fonts/ inside src/
      if (!html.includes('id="coroq-fonts"')) {
        html = html.replace('</head>', () => COROQ_FONT_CSS + '\n</head>');
      }

      // The bundle is already a classic IIFE — a module script is blocked under
      // file:// in Chrome/Edge (CORS), causing a blank page on other devices.
      html = html.replace('<script type="module" crossorigin>', () => '<script>');

      // Vite hoists the entry script into <head>; relocate the inlined classic
      // script to the end of <body> using callback replacements so `$` tokens
      // inside the JS bundle are never interpreted as regex replace patterns.
      const scriptMatch = html.match(/<script>[\s\S]*?<\/script>/);
      if (scriptMatch) {
        html = html.replace(scriptMatch[0], () => '');
        html = html.replace('</body>', () => scriptMatch[0] + '\n</body>');
      }

      fs.writeFileSync(distFile, html, 'utf-8');
      // Keep repo-root index.html synchronized for GitHub Pages deployment
      fs.writeFileSync(path.resolve(__dirname, 'index.html'), html, 'utf-8');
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
  plugins: [viteSingleFile(), coroqStaticAndBuild()],
});
