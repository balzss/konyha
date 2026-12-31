import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'

export default defineConfig({
  site: 'https://balzss.github.io',
  base: '/konyha',
  integrations: [
    starlight({
      title: 'Konyha',
      description: 'A recipe site you run yourself, or in your browser.',
      favicon: '/cooking-pot.png',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/balzss/konyha' }],
      editLink: { baseUrl: 'https://github.com/balzss/konyha/edit/main/site/' },
      customCss: ['./src/styles/custom.css'],
      pagination: false,
      lastUpdated: false,
      sidebar: [
        { label: 'Getting started', slug: 'getting-started' },
        {
          label: 'Install',
          items: [
            { slug: 'install/docker' },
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
