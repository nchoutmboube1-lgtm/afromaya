import { useState } from 'react';
import { shop } from '../shop';
import type { Product } from '../types';

/** Photo du produit, ou le médaillon du logo si elle manque ou ne charge pas. */
export function ProductImage({ product, alt = '', className }: { product: Product; alt?: string; className?: string }) {
    const [failed, setFailed] = useState<string | null>(null);
    const url = product.thumbnail_url ?? product.image_url;
    const usable = url && url !== failed;
    return (
        <img
            className={className}
            src={usable ? url : shop.medallion}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(url)}
        />
    );
}
