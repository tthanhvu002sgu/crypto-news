import { readFileSync } from 'node:fs'
import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import treasury3m from './api/treasury-3m.js'
import okxPositioning from './api/okx-positioning.js'

const mountDataRoutes = ({ middlewares }) => {
  middlewares.use('/api/treasury-3m', treasury3m)
  middlewares.use('/api/okx-positioning', okxPositioning)
}

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VERCEL ? "/" : "/crypto-news/",
  plugins: [react(), {
    name: 'data-routes',
    generateBundle() {
      // Stable URL for tabs that stay open across daily deployments.
      this.emitFile({
        type: 'asset', fileName: 'src/data/btcSupply.json',
        source: readFileSync(new URL('./src/data/btcSupply.json', import.meta.url)),
      })
    },
    configureServer: mountDataRoutes,
    configurePreviewServer: mountDataRoutes,
  }],
  server: {
    proxy: {
      '/api-okx-oi': {
        target: 'https://www.okx.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-okx-oi/, '/api/v5/rubik/stat/contracts/open-interest-history')
      },
      '/api-fred': {
        target: 'https://api.stlouisfed.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-fred/, '')
      },
      '/api-fred-graph': {
        target: 'https://fred.stlouisfed.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-fred-graph/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      },
      '/api-alphavantage': {
        target: 'https://www.alphavantage.co',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-alphavantage/, '')
      },
      '/api-coinmetrics': {
        target: 'https://community-api.coinmetrics.io',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-coinmetrics/, '')
      },
      '/api-bitbo': {
        target: 'https://bitbo.io',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-bitbo/, '')
      },
      '/api-yahoo': {
        target: 'https://query2.finance.yahoo.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-yahoo/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      },
      '/api-coinbase': {
        target: 'https://api.exchange.coinbase.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-coinbase/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      },
      '/api-coinalyze': {
        target: 'https://api.coinalyze.net',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-coinalyze/, '')
      }
    }
  }
})
