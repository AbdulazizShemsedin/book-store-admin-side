import { z } from 'zod';

import { languageTag } from '@/lib/utils/language-tag';

const language = z.string().trim().refine(value => !value || !!languageTag(value), {
  message: 'Enter a language tag such as am, en-US or om.',
});

function optionalInteger(min: number, max: number) {
  return z.preprocess(value => value === '' ? undefined : value,
    z.coerce.number().int().min(min).max(max).optional());
}

export const bookFormSchema = z.object({
  name: z
    .string()
    .min(1, 'Book title is required')
    .max(128, 'Book title must be at most 128 characters'),
  authorId: z.string().min(1, 'Author selection is required'),
  publisherId: z.string().optional(),
  // Book product format
  bookFormat: z.enum(['book_only', 'audiobook_only', 'both']).default('both'),
  // Unified Categories (up to 5 categories, optional)
  categoryIds: z
    .array(z.string())
    .max(5, 'Maximum of 5 categories allowed')
    .optional()
    .default([]),
  tags: z
    .array(z.string())
    .max(5, 'Maximum of 5 categories allowed')
    .optional()
    .default([]),
  categoryId: z.string().optional(),
  subcategoryId: z.string().optional(),
  description: z
    .string()
    .max(1024, 'Description must be at most 1024 characters')
    .optional(),
  language: language.default('en'),
  publicationYear: optionalInteger(1, 9999),
  discount: optionalInteger(1, 99),
  // Pricing fields documented in OpenAPI CreateBookRequestBody
  bookPrice: z.string().optional(),
  audioPrice: z.string().optional(),
  totalPrice: z.string().optional(),
  // Cover
  coverFileId: z.string().optional(),
  // Book asset (EPUB / PDF) - optional for audiobook-only products
  bookFileId: z.string().optional(),
  // Audiobook condition
  audiobookOption: z.enum(['has_audiobook', 'ai_generated', 'none']).default('has_audiobook'),
  hasAudiobook: z.boolean().default(false),
  narrator: z.string().optional(),
  audioFileId: z.string().optional(),
});

export type BookFormData = z.infer<typeof bookFormSchema>;

export const updateBookSchema = z.object({
  name: z
    .string()
    .min(1, 'Book title is required')
    .max(128, 'Book title must be at most 128 characters')
    .optional(),
  language: language.optional(),
  publicationYear: optionalInteger(0, 9999),
  discount: optionalInteger(0, 99),
  authorId: z.string().optional(),
  publisherId: z.string().optional(),
  description: z
    .string()
    .max(1024, 'Description must be at most 1024 characters')
    .optional(),
  status: z.enum(['public', 'private']).default('public'),
  bookPrice: z.string().optional(),
  audioPrice: z.string().optional(),
  totalPrice: z.string().optional(),
});

export type UpdateBookFormData = z.infer<typeof updateBookSchema>;
