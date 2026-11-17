import type { ComponentVariants } from '@menu-labs/shared/api';
import { Inject, Injectable } from '@nestjs/common';
import {
  componentVariantRepositoryToken,
  type ComponentVariantRepository,
} from './component-variant.repository';

/**
 * The variant of every kind a restaurant starts with, kept in code: a restaurant has rows
 * only for the kinds it chose itself (ML-0016 planning), so a new kind needs no row for
 * every restaurant.
 */
export const defaultComponentVariants: ComponentVariants = {
  menuList: 'standard',
  header: 'standard',
  dishList: 'standard',
  dish: 'standard',
  image: 'standard',
};

/** The components' variants a page is drawn with (SPEC-0002, FR29; ADR-0023). */
@Injectable()
export class ComponentVariantService {
  constructor(
    @Inject(componentVariantRepositoryToken)
    private readonly componentVariants: ComponentVariantRepository,
  ) {}

  /**
   * A variant for every kind: the restaurant's own choice where it made one, the default
   * elsewhere.
   */
  async findChosenVariants(): Promise<ComponentVariants> {
    const chosen = await this.componentVariants.listChosenVariants();
    return {
      ...defaultComponentVariants,
      ...Object.fromEntries(
        chosen.map((choice) => [choice.kind, choice.variant]),
      ),
    };
  }
}
