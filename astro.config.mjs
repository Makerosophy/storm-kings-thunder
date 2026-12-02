// @ts-check

import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import responsiveImages from './integrations/responsive-images.mjs';
import remarkCampaignMarkers from './src/utils/remark-campaign-markers.mjs';

const site = process.env.SITE;

// https://astro.build/config
export default defineConfig({
	site,
	base: process.env.BASE || '/',
	markdown: {
		remarkPlugins: [remarkCampaignMarkers],
	},
	integrations: [mdx(), ...(site ? [sitemap()] : []), responsiveImages()],
});
