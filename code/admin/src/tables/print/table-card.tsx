import type { StaffSpotCard } from '@menu-labs/shared/api';
import type { CSSProperties } from 'react';
import { poweredByText, scanForMenuText } from '@/tables/print/card-texts';
import { TableQrCode } from '@/tables/print/table-qr-code';

type TableCardProps = {
  card: StaffSpotCard;
  restaurantName: string;
  /** "Սեղան 12": in the restaurant's language, not the page's (SPEC-0003, FR15). */
  tableName: string;
  widthMm: number;
  heightMm: number;
};

/**
 * One printed table card, as on the approved mock-up (planning ML-0030): the restaurant's
 * name, "Scan for Menu", the code, the table's name and "Powered by Menu Labs", and
 * nothing more — not the area (SPEC-0003, FR15). Every size is a share of the card's
 * shorter side, in millimetres, so the card prints the same at any of its four sizes.
 */
export function TableCard({
  card,
  restaurantName,
  tableName,
  widthMm,
  heightMm,
}: TableCardProps) {
  const upright = heightMm >= widthMm;
  const unit = Math.min(widthMm, heightMm) / 100;
  const mm = (units: number) => `${units * unit}mm`;

  const restaurantStyle: CSSProperties = {
    fontSize: mm(5.4),
    fontWeight: 600,
    letterSpacing: '0.02em',
    color: '#404040',
    lineHeight: 1.2,
  };
  const scanForMenuStyle: CSSProperties = {
    fontSize: mm(4.6),
    fontWeight: 600,
    lineHeight: 1.2,
    padding: `${mm(1.2)} ${mm(3.5)}`,
    border: `max(1px, ${mm(0.5)}) solid #0a0a0a`,
    borderRadius: mm(2),
  };
  const tableNameStyle: CSSProperties = {
    fontSize: mm(upright ? 13 : 10),
    fontWeight: 700,
    lineHeight: 1.1,
  };
  const poweredByStyle: CSSProperties = {
    fontSize: mm(3),
    lineHeight: 1.2,
    color: '#737373',
  };
  const codeSize = mm(upright ? 64 : 66);
  const code = (
    <TableQrCode
      link={card.link}
      label={tableName}
      style={{
        width: codeSize,
        height: codeSize,
        flex: 'none',
        display: 'block',
      }}
    />
  );

  return (
    <article
      aria-label={tableName}
      data-table-card={card.number}
      className="box-border flex overflow-hidden bg-white text-[#0a0a0a] [overflow-wrap:anywhere]"
      style={{
        width: `${widthMm}mm`,
        height: `${heightMm}mm`,
        padding: mm(8),
        gap: mm(upright ? 3 : 6),
        flexDirection: upright ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: upright ? 'space-between' : 'flex-start',
        textAlign: upright ? 'center' : 'left',
      }}
    >
      {upright ? (
        <>
          <div style={restaurantStyle}>{restaurantName}</div>
          <div className="flex flex-col items-center" style={{ gap: mm(3) }}>
            <div style={scanForMenuStyle}>{scanForMenuText}</div>
            {code}
          </div>
          <div style={tableNameStyle}>{tableName}</div>
          <div style={poweredByStyle}>{poweredByText}</div>
        </>
      ) : (
        <>
          {code}
          <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch">
            <div className="flex flex-col items-start" style={{ gap: mm(3) }}>
              <div style={restaurantStyle}>{restaurantName}</div>
              <div style={scanForMenuStyle}>{scanForMenuText}</div>
              <div style={tableNameStyle}>{tableName}</div>
            </div>
            <div style={poweredByStyle}>{poweredByText}</div>
          </div>
        </>
      )}
    </article>
  );
}
