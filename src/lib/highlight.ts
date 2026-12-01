import type { ExpressionItem, StoryBeat } from '../types';

export interface TextSegment {
  text: string;
  expression: ExpressionItem | null;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getMatchForms(item: ExpressionItem): string[] {
  if (item.matchForms && item.matchForms.length > 0) {
    return item.matchForms;
  }
  const base = item.expression
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/~+\??/g, '')
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const raw = item.expression.trim();
  const variants = new Set<string>();
  if (raw && !raw.includes('~')) variants.add(raw);
  if (base) variants.add(base);
  return Array.from(variants).sort((a, b) => b.length - a.length);
}

/**
 * Splits a dialogue line into plain text and highlighted expression spans.
 */
export function segmentLineWithExpressions(
  text: string,
  expressions: ExpressionItem[],
): TextSegment[] {
  if (!text || expressions.length === 0) {
    return [{ text, expression: null }];
  }

  const formLookup = new Map<string, ExpressionItem>();
  const allForms: string[] = [];

  for (const item of expressions) {
    for (const form of getMatchForms(item)) {
      const normalized = form.trim();
      if (!normalized) continue;
      const key = normalized.toLowerCase();
      if (!formLookup.has(key)) {
        formLookup.set(key, item);
        allForms.push(normalized);
      }
    }
  }

  if (allForms.length === 0) {
    return [{ text, expression: null }];
  }

  allForms.sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(${allForms.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);

  return parts
    .filter((part) => part.length > 0)
    .map((part) => {
      const matched = formLookup.get(part.toLowerCase()) ?? null;
      return { text: part, expression: matched };
    });
}

export function findExpressionsInText(
  text: string,
  expressions: ExpressionItem[],
): ExpressionItem[] {
  const segments = segmentLineWithExpressions(text, expressions);
  const seen = new Set<string>();
  const found: ExpressionItem[] = [];
  for (const seg of segments) {
    if (seg.expression && !seen.has(seg.expression.id)) {
      seen.add(seg.expression.id);
      found.push(seg.expression);
    }
  }
  return found;
}

export function countStoryboardWords(beats: StoryBeat[]): number {
  let total = 0;
  for (const beat of beats) {
    for (const line of beat.lines) {
      const words = line.text
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      total += words.length;
    }
  }
  return total;
}
