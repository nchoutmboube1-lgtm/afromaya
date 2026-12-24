/** Fait voler la photo du produit vers le panier. Sans effet si le client préfère moins d'animations. */
export function flyToCart(from: Element | null | undefined) {
    const target = document.getElementById('cart-button')?.getBoundingClientRect();
    if (!(from instanceof HTMLImageElement) || !target) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const start = from.getBoundingClientRect();
    const copy = new Image();
    copy.src = from.currentSrc || from.src;
    copy.alt = '';
    copy.className = 'flying';
    Object.assign(copy.style, {
        left: `${start.left}px`,
        top: `${start.top}px`,
        width: `${start.width}px`,
        height: `${start.height}px`,
    });
    document.body.append(copy);

    const x = target.left + target.width / 2 - start.left - start.width / 2;
    const y = target.top + target.height / 2 - start.top - start.height / 2;
    const flight = copy.animate(
        [
            { transform: 'none' },
            { transform: `translate(${x * 0.4}px, ${y * 0.4 - 90}px) scale(0.7) rotate(-14deg)`, offset: 0.45 },
            { transform: `translate(${x}px, ${y}px) scale(0.08) rotate(30deg)` },
        ],
        { duration: 620, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' },
    );
    flight.onfinish = flight.oncancel = () => copy.remove();
}
