import { splitHighlights } from '@/shared/utils/highlight.ts';
import { colors } from '@/theme/tokens.ts';

interface HighlightedTextProps {
  text: string;
  query: string;
}

/** Renders `text` with occurrences of `query` wrapped in <mark> (semantic for screen readers). */
export function HighlightedText({ text, query }: HighlightedTextProps) {
  return (
    <>
      {splitHighlights(text, query).map((segment, index) =>
        segment.match ? (
          <mark
            // Segments never reorder, so the index is a stable key here.
            key={index}
            style={{ background: colors.primarySubtle, color: colors.text, padding: 0 }}
          >
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}
