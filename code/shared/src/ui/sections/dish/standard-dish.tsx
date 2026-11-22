import { MenuImage } from '@menu-labs/shared/ui/sections/image/menu-image';
import type { DishProps } from '@menu-labs/shared/ui/sections/dish/dish';

/**
 * Photos: a card — the photo, then the name with the price beside it, the description under
 * them. List: a row — a small still photo, the same texts beside it. The texts sit in one
 * block, which labels will join later (SPEC-0002, ML-0018 planning).
 */
export function StandardDish({
  view,
  name,
  description,
  price,
  image,
  imageVariant,
  tools,
  veil,
  badges,
  photoPlaceholder,
  handle,
  after,
}: DishProps) {
  const texts = (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 text-[17px] font-semibold">{name}</h3>
        <span className="shrink-0 font-semibold tabular-nums">{price}</span>
      </div>
      {description && (
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {badges}
    </div>
  );

  if (view === 'list') {
    return (
      <article className="flex items-center gap-3.5 border-b bg-background py-3">
        {handle}
        {image && (
          // 80 px: the 160-px thumbnail stays sharp on a screen of double density.
          <div
            className="relative w-20 shrink-0 overflow-hidden rounded-md"
            style={{ aspectRatio: `${image.width} / ${image.height}` }}
          >
            <MenuImage
              variant={imageVariant}
              {...image}
              alt=""
              moving={false}
            />
            {veil}
          </div>
        )}
        {texts}
        {tools}
      </article>
    );
  }

  return (
    <article className="relative overflow-hidden rounded-xl border bg-background">
      {image ? (
        <div
          className="relative"
          style={{ aspectRatio: `${image.width} / ${image.height}` }}
        >
          <MenuImage variant={imageVariant} {...image} alt="" moving />
          {veil}
        </div>
      ) : (
        photoPlaceholder
      )}
      {tools}
      <div className="px-3.5 pt-3 pb-3.5">{texts}</div>
      {after}
    </article>
  );
}
