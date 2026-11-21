import { cn } from 'cn';
import { MenuImage } from '@menu-labs/shared/ui/sections/image/menu-image';
import { CategoryBar } from '@menu-labs/shared/ui/sections/dish-list/category-bar';
import type { DishListProps } from '@menu-labs/shared/ui/sections/dish-list/dish-list';

/**
 * The sticky category bar, then each category: a still cover from edge to edge — darker at
 * the top, fading into the page at the bottom, its name and number of dishes on the fade —
 * and its dishes (ML-0018 planning, agreed on the mock-up).
 */
export function StandardDishList({
  view,
  categories,
  emptyText,
  imageVariant,
  categoryBarLabels,
  after,
}: DishListProps) {
  if (categories.length === 0) {
    return (
      <div>
        <p className="mt-6 mb-4 text-muted-foreground">{emptyText}</p>
        {after}
      </div>
    );
  }
  return (
    <div>
      <CategoryBar
        categories={categories.map(({ id, name }) => ({ id, name }))}
        labels={categoryBarLabels}
      />
      {categories.map((category) => {
        const heading = (
          <>
            <h2 className="text-[28px] leading-tight font-bold tracking-tight text-balance">
              {category.name}
            </h2>
            <span className="mt-1 block text-[13px] font-medium tracking-wide text-muted-foreground">
              {category.dishCountText}
            </span>
          </>
        );
        return (
          <section
            key={category.id}
            // The chip's own link, when its script has not run yet.
            id={`category-${category.id}`}
            data-category={category.id}
            className="pt-[22px] first-of-type:pt-0"
          >
            {category.cover ? (
              <div
                data-category-start=""
                className="relative -mx-4 overflow-hidden"
                style={{
                  aspectRatio: `${category.cover.width} / ${category.cover.height}`,
                }}
              >
                <MenuImage
                  variant={imageVariant}
                  {...category.cover}
                  alt=""
                  moving={false}
                />
                {category.veil}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[55%] bg-linear-to-b from-foreground/40 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[72%] bg-linear-to-t from-background from-[4%] via-background/85 via-[39%] to-transparent"
                />
                <div className="absolute inset-x-4 bottom-0.5 z-10">
                  {heading}
                </div>
                {category.tools}
              </div>
            ) : (
              <div data-category-start="" className="relative pr-24">
                {heading}
                {category.tools}
              </div>
            )}
            {category.badges}
            {category.description && (
              <p className="mt-2 text-sm text-muted-foreground">
                {category.description}
              </p>
            )}
            <div
              className={cn(
                view === 'photos' ? 'mt-[26px] grid gap-3.5' : 'mt-1.5',
              )}
            >
              {category.dishes}
              {category.after}
            </div>
          </section>
        );
      })}
      {after && <div className="mt-[22px]">{after}</div>}
    </div>
  );
}
