import { useTranslations } from 'next-intl';
import { PageWidth } from './page-width';
import { Eyebrow, Lede, SectionTitle } from './section-parts';
import { TableQrDemo } from './table-qr-demo';

const points = ['table', 'code', 'nfc'] as const;

/** "The menu opens in a second" (SPEC-0002, FR34; the mock-up): QR codes and NFC tags. */
export function QrSection() {
  const translate = useTranslations('landing.qr');
  return (
    <section
      id="qr"
      aria-labelledby="qr-title"
      className="bg-(--paper) py-(--section-space)"
    >
      <PageWidth className="grid items-center gap-[clamp(28px,5vw,64px)] min-[861px]:grid-cols-[1.1fr_1fr]">
        <div className="grid min-w-0 gap-4">
          <Eyebrow>{translate('eyebrow')}</Eyebrow>
          <SectionTitle id="qr-title">{translate('title')}</SectionTitle>
          <Lede className="max-w-[60ch]">{translate('lede')}</Lede>
          <ul className="m-0 mt-1.5 grid list-none gap-4 p-0">
            {points.map((point) => (
              <li
                key={point}
                className="relative grid gap-0.5 pl-[18px] before:absolute before:top-[9px] before:left-0 before:size-2 before:rounded-[2px] before:bg-(--apricot) before:content-['']"
              >
                <b>{translate(`points.${point}.title`)}</b>
                <span className="text-(--ink-soft)">
                  {translate(`points.${point}.text`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <TableQrDemo />
      </PageWidth>
    </section>
  );
}
