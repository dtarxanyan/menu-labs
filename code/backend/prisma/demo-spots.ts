import { demoId, demoMenus } from './demo-menus';

// Demo Restaurant's areas and tables (SPEC-0003, FR21), written anew with its menus on
// every run. The codes are fixed, so a local check opens `/?table=demo01` … `demo10`
// (`.claude/local-development.md`).

const hall = demoId(401);
const terrace = demoId(402);

const barMenuId = (() => {
  const bar = demoMenus.find((menu) => menu.slug === 'bar');
  if (!bar) {
    throw new Error('Demo has no menu "bar" for table 10');
  }
  return bar.id;
})();

/** An area: one language, as typed (ML-0027 planning). */
export type DemoArea = { id: string; name: string };

export const demoAreas: DemoArea[] = [
  { id: hall, name: 'Hall' },
  { id: terrace, name: 'Terrace' },
];

export type DemoSpot = {
  id: string;
  number: number;
  code: string;
  areaId: string | null;
  menuId: string | null;
};

/** The area of table `number`: 1 to 6 in "Hall", 7 to 9 on "Terrace", 10 in none. */
function areaOf(number: number): string | null {
  if (number <= 6) {
    return hall;
  }
  return number <= 9 ? terrace : null;
}

export const demoSpots: DemoSpot[] = Array.from({ length: 10 }, (_, index) => {
  const number = index + 1;
  return {
    id: demoId(411 + index),
    number,
    code: `demo${String(number).padStart(2, '0')}`,
    areaId: areaOf(number),
    // Table 10 stands at the bar and opens its menu of its own (FR21).
    menuId: number === 10 ? barMenuId : null,
  };
});
