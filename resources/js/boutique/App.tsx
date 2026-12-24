import { Route, Routes } from 'react-router-dom';
import { CartProvider } from './cart';
import { Layout } from './components/Layout';
import { LanguageProvider } from './i18n';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { ProductPage } from './pages/ProductPage';
import { LegalPage, NotFoundPage } from './pages/StaticPages';
import { TrackingPage } from './pages/TrackingPage';
import { WithdrawalPage } from './pages/WithdrawalPage';

export function App() {
    return (
        <LanguageProvider>
            <CartProvider>
                <Routes>
                    <Route element={<Layout />}>
                        <Route index element={<HomePage />} />
                        <Route path="produkte/:slug" element={<ProductPage />} />
                        <Route path="warenkorb" element={<CartPage />} />
                        <Route path="kasse" element={<CheckoutPage />} />
                        <Route path="bestellung/:number?" element={<TrackingPage />} />
                        <Route path="impressum" element={<LegalPage page="impressum" />} />
                        <Route path="agb" element={<LegalPage page="agb" />} />
                        <Route path="widerruf" element={<LegalPage page="widerruf" />} />
                        <Route path="datenschutz" element={<LegalPage page="datenschutz" />} />
                        <Route path="gewaehrleistung" element={<LegalPage page="gewaehrleistung" />} />
                        <Route path="widerrufen" element={<WithdrawalPage />} />
                        <Route path="*" element={<NotFoundPage />} />
                    </Route>
                </Routes>
            </CartProvider>
        </LanguageProvider>
    );
}
