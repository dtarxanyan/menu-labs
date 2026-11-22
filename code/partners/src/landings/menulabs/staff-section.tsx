import { Bell, EyeOff, Monitor, Users, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { KitchenScene } from './kitchen-scene';
import { PageWidth } from './page-width';
import { Eyebrow, Lede, SectionTitle } from './section-parts';

/** The four features under the scene, in the mock-up's order. */
const features: { key: string; Icon: LucideIcon }[] = [
  { key: 'screen', Icon: Monitor },
  { key: 'calls', Icon: Bell },
  { key: 'stoplist', Icon: EyeOff },
  { key: 'roles', Icon: Users },
];

/**
 * "Kitchen and floor run like clockwork" (SPEC-0002, FR34; the mock-up): the dark
 * section with the live kitchen screen and the waiter's phone across, four features in a
 * row under them.
 */
export function StaffSection() {
  const translate = useTranslations('landing.staff');
  return (
    <section
      id="staff"
      aria-labelledby="staff-title"
      className="menulabs-dark py-(--section-space)"
    >
      <PageWidth>
        <div className="mx-auto mb-(--head-space) grid max-w-[60ch] justify-items-center gap-3.5 text-center">
          <Eyebrow onDark>{translate('eyebrow')}</Eyebrow>
          <SectionTitle id="staff-title">{translate('title')}</SectionTitle>
          <Lede>{translate('lede')}</Lede>
        </div>
        <div className="grid gap-12">
          <KitchenScene />
          <div className="grid gap-8 min-[561px]:grid-cols-2 min-[980px]:grid-cols-4">
            {features.map(({ key, Icon }) => (
              <article
                key={key}
                className="grid content-start gap-3 border-t border-(--night-line) pt-5"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-(--pomegranate) text-(--on-pomegranate)">
                  <Icon
                    aria-hidden="true"
                    strokeWidth={1.8}
                    className="size-5"
                  />
                </span>
                <div>
                  <h3 className="text-[19px] leading-[1.3] font-bold">
                    {translate(`features.${key}.title`)}
                  </h3>
                  <p className="mt-1.5 text-[15px] text-(--on-night-soft)">
                    {translate(`features.${key}.text`)}
                  </p>
                  <span className="mt-2.5 block text-[13px] leading-none font-extrabold text-(--apricot)">
                    {translate(`features.${key}.outcome`)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </PageWidth>
    </section>
  );
}
