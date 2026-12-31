import React from 'react';
import { CipherText } from './ui/cipher-text';
import { getSection, type SectionId, type SectionMeta } from '@/constants/sections';

// Teal fallback for any heading rendered outside a known section.
const DEFAULT_ACCENT = { hex: '#2dd4bf', light: '#5eead4' };

const Heading = ({
  section,
  text,
  left = false,
}: {
  /** Pulls the label, its line and accent from constants/sections.ts. */
  section?: SectionId;
  /** Overrides the section's label. Required when no section is given. */
  text?: string;
  /** Set against the left edge, where what's below it is a grid of cards. */
  left?: boolean;
}) => {
  const meta: SectionMeta | null = section ? getSection(section) : null;
  const title = text ?? meta?.label ?? 'Projects';
  const accent = meta ?? DEFAULT_ACCENT;
  const line = meta?.line;

  // For "X & Y" titles, keep "X &" and "Y" on separate lines below lg so the
  // cipher animation doesn't wrap at a shifting point on smaller screens.
  const ampIndex = title.indexOf(" & ");
  const first = ampIndex !== -1 ? title.slice(0, ampIndex + 2) : title; // e.g. "Skills &"
  const second = ampIndex !== -1 ? title.slice(ampIndex + 3) : null; // e.g. "Achievements"

  return (
    <header className={`overflow-x-clip pb-8 pt-10 ${left ? 'text-left' : 'text-center'}`}>
      {/* CipherText sizes each character slot to its final glyph, so the
          display face stays width-stable during the scramble. */}
      <h2 data-sky-avoid className={`w-fit max-w-full font-display text-4xl font-bold leading-[1.08] tracking-tight text-neutral-50 md:text-6xl lg:text-7xl ${left ? '' : 'mx-auto'}`}>
        {second ? (
          <>
            <CipherText text={first} />
            <span className="hidden lg:inline"> </span>
            <br className="lg:hidden" />
            <CipherText text={second} />
          </>
        ) : (
          <CipherText text={title} />
        )}
      </h2>
      {line && (
        <p data-sky-avoid className={`mt-3.5 w-fit max-w-xl text-base md:text-lg ${left ? '' : 'mx-auto'}`} style={{ color: accent.light }}>
          {line}
        </p>
      )}
    </header>
  );
};

export default Heading;
