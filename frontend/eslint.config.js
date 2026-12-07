import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // Build output and test reports, not our code.
  globalIgnores(['.next', 'dist', 'coverage', 'playwright-report', 'test-results']),
  {
    files: ['**/*.{js,jsx,mjs}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      // Browser globals for the pages, Node globals (process, Buffer) for configs and src/proxy.js.
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    // These files export routes, settings and hooks next to components, which is expected there.
    files: ['src/app/**', 'src/proxy.js', 'src/lib/router.jsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
])