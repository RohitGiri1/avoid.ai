import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type PluginOption } from 'vite'
import { site } from './src/data/site.ts'
import { transformIndexHtmlWithSeo } from './src/lib/seo.ts'

function avoidSeoHtmlPlugin(): PluginOption {
  return {
    name: 'avoid-seo-html',
    transformIndexHtml(html) {
      return transformIndexHtmlWithSeo(html, site)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(async () => {
  const plugins: PluginOption[] = [react(), tailwindcss(), avoidSeoHtmlPlugin()]

  if (process.env.ANALYZE === '1') {
    const { visualizer } = await import('rollup-plugin-visualizer')
    plugins.push(
      visualizer({
        filename: process.env.ANALYZE_OUT || 'node_modules/.tmp/bundle-stats.json',
        template: 'raw-data',
        gzipSize: true,
        brotliSize: false,
      }) as PluginOption,
    )
  }

  return {
    plugins,
    build: {
      sourcemap: false,
      assetsInlineLimit: (filePath: string) =>
        /\.(woff2?|ttf|otf|eot)$/i.test(filePath) ? false : undefined,
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
