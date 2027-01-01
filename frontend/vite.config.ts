import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import {defineConfig, loadEnv} from 'vite'
import {contentSecurityPolicy} from '../infrastructure/lib/content-security-policy.ts'

export default defineConfig(({mode}) => ({
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  define: {
    global: "globalThis",
  },
  // The rules CloudFront sends in production, so the e2e suite, which runs on `vite preview`, fails
  // when a page needs something they do not allow. Locally, files come from the S3 stand-in.
  preview: {
    headers: {
      'Content-Security-Policy': contentSecurityPolicy({
        api: loadEnv(mode, import.meta.dirname).VITE_API_URL,
        files: 'http://*.floci:4566',
        signIn: 'https://cognito-idp.eu-west-1.amazonaws.com',
      }),
    },
  },
  test: {
    // Node 25+ ships its own experimental global localStorage, which shadows jsdom's and prints an
    // ExperimentalWarning in every worker unless --localstorage-file is given. Turn it off so jsdom's
    // Storage is the one tests see. Older Node versions reject unknown flags, so only add it on 25+.
    execArgv: Number(process.versions.node.split('.')[0]) >= 25 ? ['--no-experimental-webstorage'] : [],
    setupFiles: ['./src/test/setup.ts'],
    // Setting up jsdom was about half the run. Components (*.test.tsx) get it, on worker threads,
    // which start faster than processes. Plain *.test.ts files run in Node, in processes, so a test
    // may change process-wide state such as TZ; one that needs the DOM says so with a
    // `// @vitest-environment jsdom` first line.
    projects: [
      {
        extends: true,
        test: { name: 'components', environment: 'jsdom', pool: 'threads', include: ['src/**/*.test.tsx'] },
      },
      {
        extends: true,
        test: { name: 'logic', environment: 'node', include: ['src/**/*.test.ts'] },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/test/**', 'src/**/*.d.ts', 'src/main.tsx'],
    },
  },

}))
