import { Link } from 'react-router-dom';
import { useCart } from '../cart';
import { Icon } from '../components/Icon';
import { Ticket } from '../components/Ticket';
import { useTexts } from '../i18n';
import { usePageTitle } from '../usePageTitle';

export function CartPage() {
    const { t } = useTexts();
    const { count } = useCart();
    usePageTitle(t.ticket.title);

    return (
        <div className="wrap plain-page cart-page">
            <Link to="/" className="back">
                <Icon name="previous" />
                {t.checkout.back}
            </Link>
            <h1 className="visually-hidden">{t.ticket.title}</h1>
            <Ticket>
                <Link to="/kasse" className="button wide">
                    {t.ticket.checkout}
                </Link>
            </Ticket>
            {count === 0 && (
                <Link to="/" className="button">
                    {t.ticket.choose}
                </Link>
            )}
        </div>
    );
}
