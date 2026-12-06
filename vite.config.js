import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import treasury3m from './api/treasury-3m.js'

const mountTreasuryRoute = ({ middlewares }) => {
  middlewares.use('/api/treasury-3m', treasury3m)
}

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VERCEL ? "/" : "/crypto-news/",
  plugins: [react(), {
    name: 'treasury-3m',
    configureServer: mountTreasuryRoute,
    configurePreviewServer: mountTreasuryRoute,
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
      '/api-polymarket': {
        target: 'https://gamma-api.polymarket.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-polymarket/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      },
      '/api-calendar': {
        target: 'https://nfs.faireconomy.media',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-calendar/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      },
      '/api-cryptocompare': {
        target: 'https://min-api.cryptocompare.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-cryptocompare/, '')
      },
      '/api-coinalyze': {
        target: 'https://api.coinalyze.net',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-coinalyze/, '')
      }
    }
  }
})
