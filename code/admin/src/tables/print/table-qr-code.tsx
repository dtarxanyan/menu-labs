import { QRCodeSVG } from 'qrcode.react';
import type { CSSProperties } from 'react';

/**
 * A white fork and knife in a black circle with a white ring, so the code reads as a
 * menu (SPEC-0003, FR13), as on the approved mock-up (planning ML-0030).
 */
const forkAndKnifeBadge = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    '<circle cx="50" cy="50" r="50" fill="#ffffff"/>' +
    '<circle cx="50" cy="50" r="42" fill="#0a0a0a"/>' +
    '<g transform="translate(26 26) scale(2)" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/>' +
    '<path d="M7 2v20"/>' +
    '<path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>' +
    '</g></svg>',
)}`;

/** The code's own size; the page scales it with CSS, the SVG keeps it. */
const codeSizePixels = 256;
/** The badge's share of the code's width: small enough for level H to read past it. */
const badgeShare = 0.28;

type TableQrCodeProps = {
  link: string;
  label: string;
  style?: CSSProperties;
};

/**
 * A table's QR code: black on white, its link and nothing else; level H, so the code still
 * reads with the badge covering its centre (SPEC-0003, FR13).
 */
export function TableQrCode({ link, label, style }: TableQrCodeProps) {
  const badgeSize = Math.round(codeSizePixels * badgeShare);
  return (
    <QRCodeSVG
      value={link}
      size={codeSizePixels}
      level="H"
      marginSize={2}
      fgColor="#000000"
      bgColor="#ffffff"
      role="img"
      aria-label={label}
      style={style}
      data-link={link}
      imageSettings={{
        src: forkAndKnifeBadge,
        width: badgeSize,
        height: badgeSize,
        excavate: true,
      }}
    />
  );
}
