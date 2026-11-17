import type { ComponentVariantRepository } from '../../../src/component-variant/component-variant.repository';
import {
  ComponentVariantService,
  defaultComponentVariants,
} from '../../../src/component-variant/component-variant.service';
import type {
  ComponentVariant,
  ComponentVariantVariant,
} from '../../../src/generated/prisma/client';

const choiceOf = (
  kind: ComponentVariant['kind'],
  variant: ComponentVariantVariant,
) => ({ kind, variant }) as ComponentVariant;

describe('ComponentVariantService.findChosenVariants', () => {
  const listChosenVariants = jest.fn<
    ReturnType<ComponentVariantRepository['listChosenVariants']>,
    []
  >();
  const service = new ComponentVariantService({ listChosenVariants });

  // AC11 — spec AC25
  it('gives the default of every kind to a restaurant that chose none', async () => {
    listChosenVariants.mockResolvedValue([]);

    await expect(service.findChosenVariants()).resolves.toEqual({
      menuList: 'standard',
      header: 'standard',
      dishList: 'standard',
      dish: 'standard',
      image: 'standard',
    });
  });

  // AC11 — spec AC25
  it("lays the restaurant's own choice over the default of that kind only", async () => {
    // Only `standard` exists yet; a second variant, as a later story will add, shows the
    // choice winning.
    const laterVariant = 'compact' as ComponentVariantVariant;
    listChosenVariants.mockResolvedValue([choiceOf('header', laterVariant)]);

    await expect(service.findChosenVariants()).resolves.toEqual({
      ...defaultComponentVariants,
      header: laterVariant,
    });
  });
});
