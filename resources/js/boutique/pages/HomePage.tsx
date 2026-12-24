import { useSearchParams } from 'react-router-dom';
import { usePageTitle } from '../usePageTitle';
import { AislePage } from './AislePage';
import { Showcase } from './Showcase';

function Home() {
    usePageTitle();
    return <Showcase />;
}

/** Rayons et recherches gardent leurs adresses : `/?regal=boissons`, `/?q=gari`. */
export function HomePage() {
    const [params] = useSearchParams();
    return params.get('regal') || params.get('q') ? <AislePage /> : <Home />;
}
