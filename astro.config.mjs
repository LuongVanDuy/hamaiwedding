import { defineConfig } from 'astro/config';
import site from './src/data/site.json' with { type: 'json' };

// Vercel does this on the real site (vercel.json): a guest's own address opens the invitation.
const guestLinks = {
  name: 'guest-links',
  hooks: {
    'astro:server:setup': ({ server }) => server.middlewares.use((request, _, next) => {
      request.url = request.url.replace(/^\/(?!tao-link)[a-z0-9-]+-[a-z0-9]+\/?(?=\?|$)/, '/');
      next();
    }),
  },
};

export default defineConfig({
  site: site.url,
  output: 'static',
  integrations: [guestLinks],
  devToolbar: { enabled: false },
});
