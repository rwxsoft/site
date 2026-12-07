import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://rwxsoft.github.io/site',
  base: '/site',
  markdown: { shikiConfig: { theme: 'houston' } },
});
