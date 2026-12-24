import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Blog categories: URL slug → label. Add one here before using it in a post. */
export const CATEGORIES = {
  'medication-tips': 'Medication tips',
  'shared-care': 'Shared care',
  'vet-visits': 'Vet visits',
  'product-news': 'Product news',
} as const;
export type Category = keyof typeof CATEGORIES;

const authors = defineCollection({
  loader: file('./src/content/authors.json'),
  schema: z.object({
    name: z.string(),
    role: z.string(),
    bio: z.string(),
  }),
});

/**
 * Posts: one .md/.mdx file per post in src/content/blog; the file name is the URL slug. Care
 * guides only: never dosing advice (always "follow your vet's label").
 */
const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string().max(70),
    description: z.string().min(50).max(160),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    category: z.enum(Object.keys(CATEGORIES) as [Category, ...Category[]]),
    author: reference('authors'),
    /** Describes the cover, public/blog-images/<slug>.jpg (made by brand/scripts/blog-images.mjs). */
    imageAlt: z.string(),
    /** Drafts build locally (`astro dev`) but never in production. */
    draft: z.boolean().default(false),
  }),
});

export const collections = { authors, blog };
