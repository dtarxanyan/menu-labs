import { useTranslations } from 'next-intl';
import { AiShowcase } from './ai-showcase';
import { PageWidth } from './page-width';
import { Eyebrow, Lede, SectionTitle } from './section-parts';

/**
 * "AI works for you" (SPEC-0002, FR34): the dark section the first screen's "See how it
 * works" leads to — menu from a photo, the voice, the AI waiter.
 */
export function AiSection() {
  const translate = useTranslations('landing.ai');
  return (
    <section
      id="ai"
      aria-labelledby="ai-title"
      className="menulabs-dark overflow-hidden py-(--section-space)"
    >
      <PageWidth className="grid items-center gap-[clamp(32px,5vw,72px)] min-[900px]:grid-cols-[1fr_minmax(0,0.9fr)]">
        <AiShowcase
          head={
            <>
              <Eyebrow onDark>{translate('eyebrow')}</Eyebrow>
              <SectionTitle id="ai-title">{translate('title')}</SectionTitle>
              <Lede className="max-w-[46ch]">{translate('lede')}</Lede>
            </>
          }
        />
      </PageWidth>
    </section>
  );
}
