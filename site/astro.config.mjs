import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'

export default defineConfig({
  site: 'https://balzss.github.io',
  base: '/konyha',
  integrations: [
    starlight({
      title: 'Konyha docs',
      description: 'A minimalist, self-hosted recipe manager for developing your own recipes, fast to edit and look up.',
      favicon: '/cooking-pot.png',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/balzss/konyha' }],
      editLink: { baseUrl: 'https://github.com/balzss/konyha/edit/main/site/' },
      customCss: ['./src/styles/custom.css'],
      pagination: false,
      lastUpdated: false,
      sidebar: [
        { label: 'Why Konyha', slug: 'philosophy' },
        { label: 'Getting started', slug: 'getting-started' },
        {
          label: 'Install',
          items: [
            { slug: 'install/docker' },
            { slug: 'install/agents' },
            { slug: 'install/cloudflare' },
            { slug: 'install/static' },
          ],
        },
        {
          label: 'Usage',
          items: [
            { slug: 'usage/recipes' },
            { slug: 'usage/tags-and-search' },
            { slug: 'usage/optional-features' },
            { slug: 'usage/accounts-and-pages' },
            { slug: 'usage/settings-and-data' },
          ],
        },
        {
          label: 'Reference',
          items: [{ slug: 'reference/auth-modes' }, { slug: 'reference/environment' }, { slug: 'reference/privacy' }],
        },
      ],
    }),
  ],
})
