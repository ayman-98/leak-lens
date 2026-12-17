import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DEFAULT_SITE_URL = 'https://leak-lens-gold.vercel.app';

function seoSiteUrlPlugin(siteUrl) {
  return {
    name: 'leaklens-seo-site-url',
    transformIndexHtml(html) {
      return html.replaceAll(DEFAULT_SITE_URL, siteUrl);
    },
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      for (const fileName of ['robots.txt', 'sitemap.xml']) {
        const target = path.join(distDir, fileName);
        if (fs.existsSync(target)) {
          const content = fs.readFileSync(target, 'utf8');
          fs.writeFileSync(target, content.replaceAll(DEFAULT_SITE_URL, siteUrl), 'utf8');
        }
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteUrl = String(env.VITE_SITE_URL || DEFAULT_SITE_URL)
    .trim()
    .replace(/\/+$/, '');

  return {
    plugins: [react(), tailwindcss(), seoSiteUrlPlugin(siteUrl)],
    server: {
      port: 5173,
      strictPort: true,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-icons': ['lucide-react'],
            'vendor-http': ['axios', 'react-hot-toast'],
            'vendor-pdf': ['jspdf', 'jspdf-autotable'],
          },
        },
      },
    },
  };
});
