import rss from '@astrojs/rss';
import type { APIContext } from 'astro';

import { getPosts, postUrl } from '../lib/blog';
import { SITE } from '../site';

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: `${SITE.name} blog`,
    description: 'Pet medication tips, shared care and Doseberry news.',
    site: context.site ?? SITE.url,
    trailingSlash: false,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.pubDate,
      link: postUrl(post),
      categories: [post.data.category],
    })),
  });
}
