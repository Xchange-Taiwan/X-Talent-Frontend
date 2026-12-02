import { cn } from '@/lib/utils';

/**
 * Splits free-form 關於我 text into paragraphs on blank lines. Single line
 * breaks stay inside a paragraph (rendered with whitespace-pre-line).
 */
export function splitAboutParagraphs(
  text: string | null | undefined
): string[] {
  if (!text) return [];
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n[^\S\n]*\n\s*/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export interface ProfileAboutTextProps {
  text: string | null | undefined;
  className?: string;
}

/**
 * 關於我 body text: #474D57, 14px / 24px, 0.05em tracking, 16px between
 * paragraphs (Design Hub `.mp-about`, #1006).
 */
export function ProfileAboutText({ text, className }: ProfileAboutTextProps) {
  const paragraphs = splitAboutParagraphs(text);
  if (paragraphs.length === 0) return null;

  return (
    <div className={cn('space-y-4', className)}>
      {paragraphs.map((paragraph, idx) => (
        <p
          key={idx}
          className="text-text-secondary text-sm leading-6 tracking-[0.05em] break-words whitespace-pre-line"
        >
          {paragraph}
        </p>
      ))}
    </div>
  );
}
