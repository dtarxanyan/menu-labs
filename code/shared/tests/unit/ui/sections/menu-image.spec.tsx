import { render } from '@testing-library/react';
import { MenuImage } from '../../../../src/ui/sections/image/menu-image';

const photo = {
  address: 'https://images.example/omelette',
  width: 600,
  height: 375,
  alt: '',
};

function preferReducedMotion(reduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: reduced }) as unknown as MediaQueryList),
  );
}

describe('MenuImage', () => {
  beforeEach(() => {
    // One frame at once, so a scroll moves the picture before the test looks.
    vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) => {
      draw(0);
      return 0;
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('moves a moving picture inside its frame as the page scrolls', () => {
    preferReducedMotion(false);
    const { container } = render(
      <MenuImage variant="standard" {...photo} moving />,
    );

    window.dispatchEvent(new Event('scroll'));

    expect(container.querySelector('img')?.style.transform).toMatch(
      /^translate3d\(0, -?\d+\.\d{2}%, 0\) scale\(1\.\d{4}\)$/,
    );
  });

  it('keeps it still under the phone’s "reduce motion"', () => {
    preferReducedMotion(true);
    const { container } = render(
      <MenuImage variant="standard" {...photo} moving />,
    );

    window.dispatchEvent(new Event('scroll'));

    expect(container.querySelector('img')?.style.transform).toBe('');
  });

  it('fills its frame, still, when it does not move', () => {
    preferReducedMotion(false);
    const { container } = render(
      <MenuImage variant="standard" {...photo} moving={false} />,
    );

    window.dispatchEvent(new Event('scroll'));

    const image = container.querySelector('img');
    expect(image?.style.transform).toBe('');
    expect(image).toHaveClass('size-full', 'object-cover');
  });
});
