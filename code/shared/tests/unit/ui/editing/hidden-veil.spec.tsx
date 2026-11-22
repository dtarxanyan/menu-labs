import { render, screen } from '@testing-library/react';
import { HiddenVeil } from '../../../../src/ui/editing/hidden-veil';
import { ReasonBadges } from '../../../../src/ui/editing/reason-badges';

describe('HiddenVeil', () => {
  // ML-0020 — on a list's small photo, the grey alone; the reason is in the row's badges
  it('draws only the grey on a small photo, hidden from a screen reader', () => {
    const { container } = render(
      <HiddenVeil reason="hidden" text="Скрыто от гостей" bare />,
    );

    expect(screen.queryByText('Скрыто от гостей')).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it.each([
    ['hidden', 'Скрыто от гостей'],
    ['outsideTimeWindow', 'Вне времени · 08:00–12:00'],
    ['empty', 'Пусто — гости не видят'],
  ] as const)('says why a guest does not see it: %s', (reason, text) => {
    const { container } = render(<HiddenVeil reason={reason} text={text} />);

    expect(screen.getByText(text)).toBeInTheDocument();
    // The drawing of why, hidden from a screen reader: the words say it.
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });
});

describe('ReasonBadges', () => {
  it('marks every reason it is given', () => {
    render(
      <ReasonBadges texts={['Скрыта от гостей', 'Пусто — гости не видят']} />,
    );

    expect(screen.getByText('Скрыта от гостей')).toBeInTheDocument();
    expect(screen.getByText('Пусто — гости не видят')).toBeInTheDocument();
  });

  it('draws nothing with no reason', () => {
    const { container } = render(<ReasonBadges texts={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
