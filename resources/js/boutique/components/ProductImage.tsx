import { useState } from 'react';
import { shop } from '../shop';
import type { Product } from '../types';

interface Props {
    product: Product;
    alt?: string;
    /** Grande photo, pour les scènes ; la miniature suffit partout ailleurs. */
    large?: boolean;
    eager?: boolean;
}

/** Photo du produit, ou le médaillon du logo si elle manque ou ne charge pas. */
export function ProductImage({ product, alt = '', large = false, eager = false }: Props) {
    const [failed, setFailed] = useState<string | null>(null);
    const url = large ? product.image_url : (product.thumbnail_url ?? product.image_url);
    const usable = url && url !== failed;
    return (
        <span className="photo">
            <img
                src={usable ? url : shop.medallion}
                alt={alt}
                loading={eager ? 'eager' : 'lazy'}
                draggable={false}
                data-fly=""
                onError={() => setFailed(url)}
            />
        </span>
    );
}
