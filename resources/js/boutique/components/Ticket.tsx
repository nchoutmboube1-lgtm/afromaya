import type { ReactNode } from 'react';
import { useCart } from '../cart';
import { useTexts } from '../i18n';
import { shop } from '../shop';
import type { Quote } from '../types';
import { ProductImage } from './ProductImage';
import { Stepper } from './Stepper';

/** Papier du ticket, partagé par le panier et le suivi de commande. */
export function Receipt({ subtitle, children }: { subtitle: string; children: ReactNode }) {
    return (
        <div className="receipt">
            <p className="receipt-shop">{shop.name}</p>
            <p className="receipt-subtitle">{subtitle}</p>
            <hr />
            {children}
        </div>
    );
}

interface Props {
    /** Sous les totaux : bouton, messages, mentions. */
    children?: ReactNode;
    /** Livraison choisie à la caisse ; absente, son prix est annoncé pour plus tard. */
    delivery?: { name: string; quote: Quote | null };
}

export function Ticket({ children, delivery }: Props) {
    const { t, price } = useTexts();
    const { lines, count, subtotal } = useCart();
    const quote = delivery?.quote;
    const deposit =
        quote?.deposit_cents ?? lines.reduce((sum, l) => sum + (l.product.deposit_cents ?? 0) * l.quantity, 0);

    const deliveryPrice = !delivery
        ? t.ticket.deliveryLater
        : !quote
          ? '…'
          : quote.delivery_cents === null
            ? t.ticket.deliveryNeedsAddress
            : quote.delivery_cents === 0
              ? t.ticket.free
              : price(quote.delivery_cents);
    const total = quote && quote.delivery_cents !== null ? quote.total_cents : null;

    return (
        <section aria-label={t.ticket.title}>
            <Receipt subtitle={`${shop.street}, ${shop.city}`}>
                {lines.length === 0 ? (
                    <p>{t.ticket.empty}</p>
                ) : (
                    <>
                        <ul className="receipt-lines">
                            {lines.map(({ product, quantity }) => {
                                const problems = quote?.problems.filter((p) => p.product_slug === product.slug);
                                return (
                                    <li key={product.slug}>
                                        <ProductImage product={product} />
                                        <b>{product.name}</b>
                                        <span>{price((product.price_cents ?? 0) * quantity)}</span>
                                        <Stepper product={product} />
                                        {problems?.map((p) => (
                                            <p key={p.message} className="receipt-problem">
                                                {p.message}
                                            </p>
                                        ))}
                                    </li>
                                );
                            })}
                        </ul>
                        <hr />
                        <dl className="totals">
                            <div>
                                <dt>
                                    {t.ticket.subtotal}, {t.ticket.items(count)}
                                </dt>
                                <dd>{price(quote?.subtotal_cents ?? subtotal)}</dd>
                            </div>
                            {deposit > 0 && (
                                <div>
                                    <dt>{t.ticket.deposit}</dt>
                                    <dd>{price(deposit)}</dd>
                                </div>
                            )}
                            <div>
                                <dt>{delivery?.name ?? t.ticket.delivery}</dt>
                                <dd>{deliveryPrice}</dd>
                            </div>
                            {delivery && (
                                <div className="grand-total">
                                    <dt>{t.ticket.total}</dt>
                                    <dd key={total}>{total === null ? '…' : price(total)}</dd>
                                </div>
                            )}
                        </dl>
                        {children}
                        {!delivery && <p className="legal">{t.ticket.info}</p>}
                    </>
                )}
            </Receipt>
        </section>
    );
}
