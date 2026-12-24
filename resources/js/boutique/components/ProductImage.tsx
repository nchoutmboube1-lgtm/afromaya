import { useState } from 'react';
import { shop } from '../shop';
import type { Product } from '../types';

/** Photo du produit, ou le médaillon du logo si elle manque ou ne charge pas. */
export function ProductImage({ product, alt = '', className }: { product: Product; alt?: string; className?: string }) {
    const [failed, setFailed] = useState<string | null>(null);
    const usable = product.image_url && product.image_url !== failed;
    return (
        <img
            className={className}
            src={usable ? product.image_url! : shop.medallion}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(product.image_url)}
        />
    );
}
