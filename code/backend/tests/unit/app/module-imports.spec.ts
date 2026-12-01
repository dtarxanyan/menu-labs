import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { AppModule } from '../../../src/app/app.module';
import { RegistriesModule } from '../../../src/app/registries.module';
import { AreaModule } from '../../../src/area/area.module';
import { AuthModule } from '../../../src/auth/auth.module';
import { CategoryModule } from '../../../src/category/category.module';
import { CompanyModule } from '../../../src/company/company.module';
import { ComponentVariantModule } from '../../../src/component-variant/component-variant.module';
import { DatabaseModule } from '../../../src/database/database.module';
import { DishModule } from '../../../src/dish/dish.module';
import { GuestModule } from '../../../src/guest/guest.module';
import { ImagesModule } from '../../../src/images/images.module';
import { MenuModule } from '../../../src/menu/menu.module';
import { MenuHistoryModule } from '../../../src/menu-history/menu-history.module';
import { MenuManagementModule } from '../../../src/menu-management/menu-management.module';
import { PagesModule } from '../../../src/pages/pages.module';
import { RbacModule } from '../../../src/rbac/rbac.module';
import { RestaurantModule } from '../../../src/restaurant/restaurant.module';
import { SpotModule } from '../../../src/spot/spot.module';
import { SpotManagementModule } from '../../../src/spot-management/spot-management.module';
import { StorageModule } from '../../../src/storage/storage.module';
import { StorageManagementModule } from '../../../src/storage-management/storage-management.module';

// The kinds of ADR-0027. A new module goes into one of these lists, or the last test
// fails naming it.
const managementModules: unknown[] = [
  AuthModule,
  MenuManagementModule,
  StorageManagementModule,
  SpotManagementModule,
];
const plainModules: unknown[] = [
  AreaModule,
  CategoryModule,
  CompanyModule,
  ComponentVariantModule,
  DishModule,
  GuestModule,
  ImagesModule,
  MenuModule,
  MenuHistoryModule,
  PagesModule,
  RbacModule,
  RestaurantModule,
  SpotModule,
];
// What every module may stand on (ADR-0027, ADR-0029), and the application's own level
// above them all.
const foundationModules: unknown[] = [DatabaseModule, StorageModule];
const applicationModules: unknown[] = [AppModule, RegistriesModule];

const sourceFolder = join(__dirname, '..', '..', '..', 'src');

const nameOf = (module: unknown) => (module as { name: string }).name;

const importsOf = (module: unknown): unknown[] =>
  Reflect.getMetadata(MODULE_METADATA.IMPORTS, module as object) ?? [];

/** Every class exported from a `*.module.ts` file under `src/`. */
function allModules(): unknown[] {
  return readdirSync(sourceFolder, { recursive: true, encoding: 'utf-8' })
    .filter((path) => path.endsWith('.module.ts'))
    .flatMap((path) =>
      Object.values(
        require(join(sourceFolder, path)) as Record<string, unknown>,
      ),
    );
}

describe('the imports between modules (ADR-0027)', () => {
  // AC1
  it.each(plainModules.map((module) => [nameOf(module), module]))(
    'lets the plain module %s import only the foundation',
    (_name, module) => {
      expect(
        importsOf(module).filter(
          (imported) => !foundationModules.includes(imported),
        ),
      ).toEqual([]);
    },
  );

  // AC1
  it.each(managementModules.map((module) => [nameOf(module), module]))(
    'lets the management module %s import only plain modules and database',
    (_name, module) => {
      expect(
        importsOf(module)
          .filter(
            (imported) =>
              !plainModules.includes(imported) &&
              !foundationModules.includes(imported),
          )
          .map(nameOf),
      ).toEqual([]);
    },
  );

  it('knows the kind of every module under src/', () => {
    const known = [
      ...managementModules,
      ...plainModules,
      ...foundationModules,
      ...applicationModules,
    ];
    expect(
      allModules()
        .filter((module) => !known.includes(module))
        .map(nameOf),
    ).toEqual([]);
  });
});

describe('the foundation modules (ADR-0029)', () => {
  it.each(foundationModules.map((module) => [nameOf(module), module]))(
    'lets %s import no module of the application',
    (_name, module) => {
      expect(importsOf(module)).toEqual([]);
    },
  );
});
