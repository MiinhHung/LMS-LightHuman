import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

/**
 * Astryx neutral theme with the app's own typefaces and status colors.
 * The variables are set by next/font in src/app/layout.tsx; keep the
 * stacks in step with --font-sans / --font-display / --font-mono in globals.css.
 * The tokens below have the same name in globals.css @theme. Astryx sets them on
 * its wrapper, so without this the app's text-success / bg-info classes would show
 * neutral's colors. [light, dark]; light must match globals.css.
 * After editing run: npx astryx theme build src/themes/lighthuman/lighthumanTheme.ts
 */
export const lighthumanTheme = defineTheme({
  name: 'lighthuman',
  extends: neutralTheme,
  tokens: {
    '--color-success': ['#1f7a52', '#64af4c'],
    '--color-info': ['#1f3576', '#6d9cfe'],
  },
  typography: {
    body: {
      family: 'var(--font-be-vietnam)',
      fallbacks: '"Segoe UI", system-ui, sans-serif',
    },
    heading: {
      family: 'var(--font-bricolage)',
      fallbacks: '"Segoe UI", system-ui, sans-serif',
    },
    code: {
      family: 'ui-monospace',
      fallbacks: '"Cascadia Mono", monospace',
    },
  },
});
