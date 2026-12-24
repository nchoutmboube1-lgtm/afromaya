import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTexts } from '../i18n';
import { canBuy, pick, stars } from '../selection';
import type { Product } from '../types';
import { AddToCart } from './AddToCart';
import { Icon } from './Icon';
import { ProductImage } from './ProductImage';

const TURN_MS = 5200;
const SWIPE_PX = 60;
/** Place des produits autour de la vedette : gauche et haut en %, inclinaison en degrés. */
const spots = [
    [7, 20, -14],
    [23, 47, 10],
    [72, 20, 12],
    [84, 43, -10],
    [66, 56, 8],
] as const;

const reducesMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Un produit géant à la fois, sur sa couleur, avec ses voisins de rayon autour. */
export function Hero({ products }: { products: Product[] }) {
    const { t, lang, price } = useTexts();
    const [current, setCurrent] = useState(0);
    const [playing, setPlaying] = useState(() => !reducesMotion());
    const scene = useRef<HTMLElement>(null);
    const swipeStart = useRef<number | null>(null);

    const shown = stars.flatMap((star) => {
        const product = products.find((p) => p.slug === star.slug && canBuy(p));
        return product ? [{ ...star, product, neighbours: pick(products, star.around) }] : [];
    });
    const total = shown.length;
    const star = shown[current % total];

    useEffect(() => {
        if (!playing || total < 2) return;
        const timer = setInterval(() => {
            const node = scene.current;
            const busy =
                document.hidden ||
                document.querySelector('dialog[open]') ||
                node?.querySelector(':is(.hero-info, .arrows, .hero-rail):hover') ||
                node?.contains(document.activeElement) ||
                (node?.getBoundingClientRect().bottom ?? 0) < 200;
            if (!busy) setCurrent((n) => (n + 1) % total);
        }, TURN_MS);
        return () => clearInterval(timer);
    }, [playing, total, current]);

    if (!star) return null;
    const go = (step: number) => setCurrent((n) => (n + step + total) % total);

    // Le décor suit la souris sans passer par React : un rendu par mouvement serait trop lourd.
    function follow(event: PointerEvent<HTMLElement>) {
        if (event.pointerType === 'touch' || reducesMotion()) return;
        const box = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty('--x', String((event.clientX - box.left) / box.width - 0.5));
        event.currentTarget.style.setProperty('--y', String((event.clientY - box.top) / box.height - 0.5));
    }

    return (
        <section
            ref={scene}
            className={`hero tone-${star.tone}`}
            aria-label={t.home.stars}
            onPointerMove={follow}
            onPointerDown={(event) => {
                swipeStart.current = event.clientX;
            }}
            onPointerUp={(event) => {
                const distance = swipeStart.current === null ? 0 : event.clientX - swipeStart.current;
                swipeStart.current = null;
                if (Math.abs(distance) > SWIPE_PX) go(distance < 0 ? 1 : -1);
            }}
        >
            <div key={star.slug} className="hero-scene" data-fly-area="">
                <div className={`hero-ground tone-${star.tone}`} />
                <p className="hero-word" aria-hidden="true">
                    {[...star.word[lang]].map((letter, i) => (
                        <span key={i} style={{ '--i': i } as CSSProperties}>
                            {letter}
                        </span>
                    ))}
                </p>
                <Link to={`/produkte/${star.slug}`} className="hero-star" aria-label={star.product.name}>
                    <ProductImage product={star.product} large eager />
                </Link>
                {star.neighbours.map((product, i) => {
                    const [left, top, angle] = spots[i % spots.length]!;
                    return (
                        <Link
                            key={product.slug}
                            to={`/produkte/${product.slug}`}
                            className="hero-side"
                            aria-label={product.name}
                            style={
                                {
                                    left: `${left}%`,
                                    top: `${top}%`,
                                    '--angle': `${angle}deg`,
                                    '--i': i,
                                    '--from-x': `${50 - left}vw`,
                                    '--from-y': `${(50 - top) / 2}vh`,
                                } as CSSProperties
                            }
                        >
                            <ProductImage product={product} eager />
                        </Link>
                    );
                })}
                <div className="hero-info">
                    <h1>{star.product.name}</h1>
                    <p>
                        <b>{price(star.product.price_cents ?? 0)}</b> {t.product.tax}
                        {star.product.deposit_cents !== null &&
                            `, ${t.product.deposit(price(star.product.deposit_cents))}`}
                    </p>
                    <AddToCart product={star.product} label={t.product.addLong} />
                </div>
            </div>
            <div className="arrows">
                <button type="button" aria-label={t.home.previous} onClick={() => go(-1)}>
                    <Icon name="previous" />
                </button>
                <button type="button" aria-label={playing ? t.home.pause : t.home.play} onClick={() => setPlaying(!playing)}>
                    <Icon name={playing ? 'pause' : 'play'} />
                </button>
                <button type="button" aria-label={t.home.next} onClick={() => go(1)}>
                    <Icon name="next" />
                </button>
            </div>
            <div className="hero-rail">
                {shown.map((item, i) => (
                    <button
                        key={item.slug}
                        type="button"
                        aria-label={item.product.name}
                        aria-pressed={item === star}
                        onClick={() => setCurrent(i)}
                    >
                        <ProductImage product={item.product} eager />
                    </button>
                ))}
            </div>
        </section>
    );
}
