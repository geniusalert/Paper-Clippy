import { z } from 'zod';
import { LessonSpecSchema } from './schema.js';

const optionalTrimmedString = (max: number) => z.string().trim().min(1).max(max).optional();

export const CaptureContextSchema = z
  .object({
    selectedText: z.string().trim().min(1).max(20_000),
    sourceKind: z.enum(['page', 'pdf']),
    url: z.string().trim().min(1).max(4_096),
    pageTitle: z.string().trim().min(1).max(500),
    heading: optionalTrimmedString(500),
    surroundingText: z.string().trim().max(30_000).default(''),
    pdfPage: z.number().int().positive().optional(),
    documentTitle: optionalTrimmedString(500),
    imageDataUrl: z
      .string()
      .max(2_800_000)
      .regex(/^data:image\/(?:png|jpeg|webp);base64,/, 'must be a supported image data URL')
      .optional(),
  })
  .superRefine((capture, ctx) => {
    if (capture.sourceKind === 'pdf' && capture.pdfPage === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pdfPage'],
        message: 'is required for a PDF selection',
      });
    }
    if (capture.sourceKind === 'page' && capture.pdfPage !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pdfPage'],
        message: 'is only valid for a PDF selection',
      });
    }
  });

export const LessonRequestSchema = z.object({
  context: CaptureContextSchema,
  question: z.string().trim().min(1).max(2_000),
  stream: z.boolean().optional().default(false),
});

export const ConversationTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(8_000),
});

export const ChatRequestSchema = z.object({
  question: z.string().trim().min(1).max(2_000),
  context: CaptureContextSchema,
  lesson: LessonSpecSchema.optional(),
  currentStepId: z.string().min(1).max(200).optional(),
  history: z.array(ConversationTurnSchema).max(20).default([]),
});

export const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(4_000),
  voice: z.string().trim().min(1).max(100).default('alloy'),
});

export const TextFallbackSchema = z.object({
  kind: z.literal('text-fallback'),
  message: z.string().min(1),
  reason: z.enum(['validation_failed', 'provider_unavailable', 'generation_failed']),
});

export type CaptureContext = z.infer<typeof CaptureContextSchema>;
export type LessonRequest = z.infer<typeof LessonRequestSchema>;
export type ConversationTurn = z.infer<typeof ConversationTurnSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type TtsRequest = z.infer<typeof TtsRequestSchema>;
export type TextFallback = z.infer<typeof TextFallbackSchema>;
