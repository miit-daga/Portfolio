import React from 'react';
import { CipherText } from './ui/cipher-text';
import { getSection, type SectionId, type SectionMeta } from '@/constants/sections';

// Teal fallback for any heading rendered outside a known section.
const DEFAULT_ACCENT = { light: '#5eead4' };

const Heading = ({
  section,
  text,
}: {
  /** Pulls the label, eyebrow, index and accent from constants/sections.ts. */
  section?: SectionId;
  /** Overrides the section's label. Required when no section is given. */
  text?: string;
}) => {
  const meta: SectionMeta | null = section ? getSection(section) : null;
  const title = text ?? meta?.label ?? 'Projects';
  const accent = meta ?? DEFAULT_ACCENT;

  // For "X & Y" titles, keep "X &" and "Y" on separate lines below lg so the
  // cipher animation doesn't wrap at a shifting point on smaller screens.
  const ampIndex = title.indexOf(" & ");
  const first = ampIndex !== -1 ? title.slice(0, ampIndex + 2) : title; // e.g. "Skills &"
  const second = ampIndex !== -1 ? title.slice(ampIndex + 3) : null; // e.g. "Achievements"

  return (
    <div className='py-10 text-center overflow-x-clip'>
      {/* Mission-log eyebrow: gives the page a spine, and carries the section's
          colour. The title under it is plain white, like the name on the entry
          screen; its one effect is the scramble as it arrives. */}
      {meta?.eyebrow && meta.index !== null && (
        <p data-sky-avoid className="mb-3 font-mono text-xs uppercase tracking-[0.35em]" style={{ color: accent.light }}>
          {String(meta.index).padStart(2, '0')} &middot; {meta.eyebrow}
        </p>
      )}

      {/* CipherText sizes each character slot to its final glyph, so the
          display face stays width-stable during the scramble. */}
      <h2
        data-sky-avoid
        className='font-display font-bold text-4xl md:text-6xl lg:text-7xl tracking-tight leading-[1.2] text-white [text-shadow:0_2px_14px_rgba(2,6,23,0.9)]'
      >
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
    </div>
  );
};

export default Heading;
