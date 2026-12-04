import { z } from 'zod';

export const DomainSchema = z.enum(['physics', 'math', 'cs', 'bio', 'econ', 'general']);
export const ModelKindSchema = z.enum([
  'linear_motion',
  'projectile',
  'function_plot',
  'algorithm_trace',
  'graph_network',
  'static_diagram',
]);
export const FunctionPlotIdSchema = z.enum([
  'identity',
  'quadratic',
  'cubic',
  'sine',
  'cosine',
  'exponential',
  'absolute',
]);
export const ExploreActionKindSchema = z.enum([
  'introduce_object',
  'show_vector',
  'derive_equation',
  'animate_motion',
  'plot_function',
  'highlight',
  'annotate',
]);
export const StrokeKindSchema = z.enum([
  'path',
  'line',
  'arrow',
  'circle',
  'rect',
  'text',
  'latex',
  'axes',
  'curve',
]);

const finiteNumber = z.number().finite();
const geometryValue = z.union([
  finiteNumber,
  z.string(),
  z.array(finiteNumber),
  z.array(z.string()),
  z.array(z.tuple([finiteNumber, finiteNumber])),
]);

export const ControlSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    min: finiteNumber,
    max: finiteNumber,
    step: finiteNumber.positive(),
    default: finiteNumber,
    unit: z.string(),
  })
  .superRefine((control, ctx) => {
    if (control.min > control.max)
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['min'], message: 'must be <= max' });
    if (control.default < control.min || control.default > control.max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['default'],
        message: 'must be within min and max',
      });
    }
  });

export const ExploreActionSchema = z.object({
  kind: ExploreActionKindSchema,
  target: z.string().min(1),
  props: z.record(z.string(), z.unknown()).default({}),
  durationMs: z.number().int().nonnegative(),
});

export const BoardStrokeSchema = z.object({
  kind: StrokeKindSchema,
  geom: z.record(z.string(), geometryValue),
  style: z.object({
    color: z.string().min(1),
    width: finiteNumber.nonnegative(),
    sketch: finiteNumber.min(0).max(1),
    fill: z.string().optional(),
    fontSize: finiteNumber.positive().optional(),
  }),
  drawMs: z.number().int().nonnegative(),
  delayMs: z.number().int().nonnegative(),
  erase: z.boolean().optional(),
});

export const BoardScriptSchema = z.object({
  viewBox: z.tuple([finiteNumber, finiteNumber, finiteNumber.positive(), finiteNumber.positive()]),
  strokes: z.array(BoardStrokeSchema),
});

export const LessonStepSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  narration: z.string().min(1),
  explore: z.object({ actions: z.array(ExploreActionSchema) }),
  board: BoardScriptSchema,
});

export const LessonSpecSchema = z.object({
  id: z.string().min(1),
  concept: z.string().min(1),
  domain: DomainSchema,
  summary: z.string().min(1),
  equations: z.array(z.object({ latex: z.string().min(1), label: z.string().min(1) })),
  assumptions: z.array(z.string()),
  model: z
    .object({
      kind: ModelKindSchema,
      params: z.record(z.string(), z.union([finiteNumber, z.string()])),
      controls: z.array(ControlSchema),
    })
    .superRefine((model, ctx) => {
      if (model.kind !== 'function_plot') return;
      const functionId = FunctionPlotIdSchema.safeParse(model.params.functionId);
      if (!functionId.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['params', 'functionId'],
          message: 'must name a supported predefined function plot',
        });
      }
    }),
  steps: z.array(LessonStepSchema).min(1),
  checks: z.array(z.object({ question: z.string().min(1), answer: z.string().min(1) })).optional(),
});

export type Domain = z.infer<typeof DomainSchema>;
export type ModelKind = z.infer<typeof ModelKindSchema>;
export type FunctionPlotId = z.infer<typeof FunctionPlotIdSchema>;
export type Control = z.infer<typeof ControlSchema>;
export type ExploreAction = z.infer<typeof ExploreActionSchema>;
export type BoardStroke = z.infer<typeof BoardStrokeSchema>;
export type BoardScript = z.infer<typeof BoardScriptSchema>;
export type LessonStep = z.infer<typeof LessonStepSchema>;
export type LessonSpec = z.infer<typeof LessonSpecSchema>;

export type LessonParseResult =
  | { success: true; data: LessonSpec }
  | { success: false; issues: Array<{ path: string; message: string }> };

export function parseLessonSpec(input: unknown): LessonParseResult {
  const result = LessonSpecSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data };
  return {
    success: false,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.length ? issue.path.join('.') : '<root>',
      message: issue.message,
    })),
  };
}
