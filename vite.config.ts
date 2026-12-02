import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

const noticePaths = {
  'animate-ui.txt': './docs/ANIMATE-UI-LICENSE.md',
  'motion.txt': './docs/MOTION-NOTICES.md',
  'shadcn-tailwind.txt': './src/vendor/shadcn-tailwind-4.13.0.LICENSE.md',
  'third-party.txt': './docs/THIRD_PARTY_NOTICES.md',
} as const;

function readNotice(path: string) {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

const banner = ['/*!', readNotice(noticePaths['animate-ui.txt']), readNotice(noticePaths['motion.txt']), '*/'].join('\n');
// Refuse to put unescaped comment delimiters into executable output.
if (banner.indexOf('*/') !== banner.length - 2) throw new Error('notice contains a JavaScript comment terminator');

export default defineConfig({
  plugins: [react(), {
    name: 'third-party-notices',
    apply: 'build',
    generateBundle() {
      for (const [name, path] of Object.entries(noticePaths)) {
        this.emitFile({ type: 'asset', fileName: 'notices/' + name, source: readNotice(path) });
      }
    },
  }],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { outDir: 'dist', sourcemap: false, rolldownOptions: { output: { banner, comments: { legal: true } } } },
});
