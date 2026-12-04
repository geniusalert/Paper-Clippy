import {
  parseLessonSpec,
  type CaptureContext,
  type ChatRequest,
  type LessonSpec,
  type TextFallback,
} from '@paper-clippy/contract';

export type LessonApiResult =
  { kind: 'lesson'; lesson: LessonSpec; repaired: boolean } | TextFallback;

export interface SseEvent {
  event: string;
  data: unknown;
}

export function parseSseBlock(block: string): SseEvent | null {
  let event = 'message';
  const data: string[] = [];
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    if (line.startsWith('data:')) data.push(line.slice(5).trim());
  }
  if (!data.length) return null;
  try {
    return { event, data: JSON.parse(data.join('\n')) as unknown };
  } catch {
    return null;
  }
}

function validateLessonResult(value: unknown): LessonApiResult {
  if (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    value.kind === 'lesson' &&
    'lesson' in value
  ) {
    const parsed = parseLessonSpec(value.lesson);
    if (parsed.success) {
      return {
        kind: 'lesson',
        lesson: parsed.data,
        repaired: 'repaired' in value && value.repaired === true,
      };
    }
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    value.kind === 'text-fallback' &&
    'message' in value &&
    typeof value.message === 'string'
  ) {
    return value as TextFallback;
  }
  throw new Error('The server returned an invalid lesson response.');
}

export async function requestLesson(
  context: CaptureContext,
  question: string,
  signal: AbortSignal,
  onStatus: (stage: string) => void,
): Promise<LessonApiResult> {
  const response = await fetch('/api/lesson', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
    body: JSON.stringify({ context, question, stream: true }),
    signal,
  });
  if (!response.ok || !response.body)
    throw new Error('Paper Clippy could not reach the lesson service.');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? '';
    for (const block of blocks) {
      const event = parseSseBlock(block);
      if (!event) continue;
      if (
        event.event === 'status' &&
        typeof event.data === 'object' &&
        event.data &&
        'stage' in event.data
      ) {
        onStatus(String(event.data.stage));
      }
      if (event.event === 'lesson' || event.event === 'fallback')
        return validateLessonResult(event.data);
    }
    if (done) break;
  }
  throw new Error('The lesson stream ended before a result arrived.');
}

export async function requestFollowUp(body: ChatRequest, signal: AbortSignal) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error('Paper Clippy could not answer the follow-up.');
  const value = (await response.json()) as unknown;
  if (
    !value ||
    typeof value !== 'object' ||
    !('answer' in value) ||
    typeof value.answer !== 'string'
  ) {
    throw new Error('The chat service returned an invalid response.');
  }
  return value.answer;
}
