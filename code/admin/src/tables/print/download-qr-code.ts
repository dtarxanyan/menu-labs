import type { StaffSpotCard } from '@menu-labs/shared/api';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { TableQrCode } from '@/tables/print/table-qr-code';

/** `table-12.svg` (SPEC-0003, FR16). */
export function qrCodeFileName(spotNumber: number): string {
  return `table-${spotNumber}.svg`;
}

/**
 * A table's QR code alone, with its fork and knife and no text, as an SVG file: the same
 * drawing the card prints, taken off screen (SPEC-0003, FR16; planning ML-0030).
 */
export function qrCodeSvg(card: StaffSpotCard, label: string): string {
  const container = document.createElement('div');
  const root = createRoot(container);
  flushSync(() =>
    root.render(createElement(TableQrCode, { link: card.link, label })),
  );
  const svg = container.querySelector('svg');
  if (!svg) {
    root.unmount();
    throw new Error('The QR code drew no SVG');
  }
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const markup = `<?xml version="1.0" encoding="UTF-8"?>\n${svg.outerHTML}`;
  root.unmount();
  return markup;
}

/** Saves the file through the browser, as a link to it pressed once. */
export function downloadQrCode(card: StaffSpotCard, label: string): void {
  const file = new Blob([qrCodeSvg(card, label)], { type: 'image/svg+xml' });
  const address = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = address;
  link.download = qrCodeFileName(card.number);
  link.click();
  URL.revokeObjectURL(address);
}
