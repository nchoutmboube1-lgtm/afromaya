import { useEffect } from 'react';
import { shop } from './shop';

export function usePageTitle(title?: string) {
    useEffect(() => {
        document.title = title ? `${title} | ${shop.name}` : shop.name;
    }, [title]);
}
