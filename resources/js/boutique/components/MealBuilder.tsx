import { useRef, useState } from 'react';
import { useCart } from '../cart';
import { flyToCart } from '../flyToCart';
import { useTexts } from '../i18n';
import { canBuy, mealParts, pick, type Tone } from '../selection';
import type { Product } from '../types';
import { Icon } from './Icon';
import { ProductImage } from './ProductImage';

const parts = Object.keys(mealParts) as (keyof typeof mealParts)[];
const tones: Tone[] = ['brown', 'gold', 'olive'];

/** Une base, une sauce, un goût : trois rouleaux à faire tourner, ajoutés ensemble au ticket. */
export function MealBuilder({ products }: { products: Product[] }) {
    const { t, price } = useTexts();
    const { quantityOf, setQuantity } = useCart();
    const [turns, setTurns] = useState([0, 0, 0]);
    const section = useRef<HTMLElement>(null);

    const choices = parts.map((part) => pick(products, mealParts[part]).filter(canBuy));
    if (choices.some((list) => list.length === 0)) return null;
    const meal = choices.map((list, i) => list[turns[i]! % list.length]!);

    function turn(part: number, step: number) {
        const { length } = choices[part]!;
        setTurns(turns.map((n, i) => (i === part ? (n + step + length) % length : n)));
    }

    function addAll() {
        section.current?.querySelectorAll('[data-fly]').forEach(flyToCart);
        meal.forEach((product) =>
            setQuantity(product, Math.min(quantityOf(product.slug) + 1, product.max_quantity)),
        );
    }

    return (
        <section className="meal tone-sand" ref={section}>
            <div className="wrap">
                <h2>{t.home.meal}</h2>
                <p>{t.home.mealIntro}</p>
                <div className="reels">
                    {meal.map((product, i) => {
                        const label = t.home.mealParts[parts[i]!];
                        return (
                            <div key={parts[i]} className={`reel tone-${tones[i]}`}>
                                <h3>{label}</h3>
                                <div className="reel-window">
                                    <ProductImage key={product.slug} product={product} />
                                    <button type="button" aria-label={`${label}: ${t.home.previous}`} onClick={() => turn(i, -1)}>
                                        <Icon name="previous" />
                                    </button>
                                    <button type="button" aria-label={`${label}: ${t.home.next}`} onClick={() => turn(i, 1)}>
                                        <Icon name="next" />
                                    </button>
                                </div>
                                <p aria-live="polite">
                                    {product.name}, {price(product.price_cents ?? 0)}
                                </p>
                            </div>
                        );
                    })}
                </div>
                <div className="meal-total">
                    <b>{price(meal.reduce((sum, product) => sum + (product.price_cents ?? 0), 0))}</b>
                    <button type="button" className="button" onClick={addAll}>
                        {t.home.mealAdd}
                    </button>
                </div>
            </div>
        </section>
    );
}
