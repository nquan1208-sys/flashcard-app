import { z } from 'zod'

type ValidationMessage = (key: string, limit?: number) => string

export function loginSchema(message: ValidationMessage) {
  return z.object({
    email: z.string().trim().pipe(z.email({ pattern: z.regexes.html5Email, error: message('email') })),
    password: z.string().min(1, message('passwordRequired')),
  })
}

export function deckSchema(message: ValidationMessage) {
  const titleLimit = message('tooLong', 100)
  const descriptionLimit = message('tooLong', 2000)
  return z.object({
    title: z.string().trim().min(1, message('titleRequired')).max(100, titleLimit),
    title_en: z.string().trim().max(100, titleLimit),
    description: z.string().trim().max(2000, descriptionLimit),
    description_en: z.string().trim().max(2000, descriptionLimit),
    level_id: z.string().min(1, message('levelRequired')),
    topic_id: z.string(),
  })
}

export const withdrawalReasonSchema = z.string().trim().min(1, 'reasonRequired').max(500, 'tooLong')

export const imageSchema = z.file().min(1, 'invalidImage').max(5 * 1024 * 1024, 'tooLarge')
