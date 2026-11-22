import { useTranslations } from 'next-intl';
import { MenulabsLogo } from './menulabs-logo';
import { PageWidth } from './page-width';
import { Eyebrow, Lede, SectionTitle } from './section-parts';

const rows = [
  'create',
  'languages',
  'edit',
  'questions',
  'sales',
  'guests',
  'kitchen',
  'commission',
] as const;

/**
 * "Not just a QR menu" (SPEC-0002, FR34; the mock-up): MenuLabs, in a dark column,
 * against usual solutions, row by row. On a narrow screen the table scrolls inside its
 * own box, never the page.
 */
export function ComparisonSection() {
  const translate = useTranslations('landing.compare');
  return (
    <section
      aria-labelledby="compare-title"
      className="bg-(--paper-tint) py-(--section-space)"
    >
      <PageWidth>
        <div className="mx-auto mb-(--head-space) grid max-w-[820px] justify-items-center gap-3.5 text-center">
          <Eyebrow>{translate('eyebrow')}</Eyebrow>
          <SectionTitle id="compare-title">{translate('title')}</SectionTitle>
          <Lede>{translate('lede')}</Lede>
        </div>
        <div className="mx-auto max-w-[980px] overflow-x-auto drop-shadow-(--shadow-table)">
          <table className="w-full min-w-[620px] border-separate border-spacing-0">
            <thead>
              <tr>
                <th scope="col" className="w-[22%] px-5 pb-[18px]">
                  <span className="sr-only">{translate('criterion')}</span>
                </th>
                <th
                  scope="col"
                  className="w-[42%] rounded-t-[22px] bg-(--night) px-5 pt-[22px] pb-[18px] text-left"
                >
                  <span className="inline-flex items-center gap-2.5 font-(family-name:--font-display) text-lg leading-none font-bold">
                    <MenulabsLogo onDark />
                  </span>
                </th>
                <th
                  scope="col"
                  className="px-5 pb-[18px] text-left text-[13px] leading-none font-bold tracking-[0.06em] text-(--ink-soft) uppercase"
                >
                  {translate('them')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row}>
                  <th
                    scope="row"
                    className="border-t border-(--line) px-5 py-4 text-left text-[15px] font-extrabold"
                  >
                    {translate(`rows.${row}.label`)}
                  </th>
                  <td
                    className={`border-t border-(--night-line) bg-(--night) px-5 py-4 font-bold text-(--on-night) ${
                      index === rows.length - 1
                        ? 'rounded-b-[22px] pb-[22px]'
                        : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="mr-2.5 inline-grid size-[22px] place-items-center rounded-full bg-(--mint) align-[-5px] text-xs font-extrabold text-(--paper)"
                    >
                      ✓
                    </span>
                    {translate(`rows.${row}.us`)}
                  </td>
                  <td className="border-t border-(--line) px-5 py-4 text-(--ink-soft)">
                    <span
                      aria-hidden="true"
                      className="mr-2.5 inline-grid size-[22px] place-items-center rounded-full bg-(--line) align-[-5px] text-xs font-extrabold text-(--ink-soft)"
                    >
                      ✕
                    </span>
                    {translate(`rows.${row}.them`)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PageWidth>
    </section>
  );
}
