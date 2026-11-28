export interface PriceTagProps {
  price: number;
  compareAt?: number;
  currency?: string;
  locale?: string;
}

/** Precio en formato local. El envío va incluido en el precio (R6.2): no mostrar "+ envío". */
export function PriceTag({ price, compareAt, currency = "COP", locale = "es-CO" }: PriceTagProps) {
  const fmt = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 });
  const onSale = compareAt !== undefined && compareAt > price;
  return (
    <span className="sl-price">
      <strong className={onSale ? "sl-price__now sl-price__now--offer" : "sl-price__now"}>{fmt.format(price)}</strong>
      {onSale && <s className="sl-price__was">{fmt.format(compareAt)}</s>}
    </span>
  );
}
