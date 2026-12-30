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
          label: 'Reference',
          items: [{ slug: 'reference/auth-modes' }, { slug: 'reference/environment' }],
        },
      ],
    }),
  ],
})
