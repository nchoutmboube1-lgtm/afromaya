import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { OrderStatus } from '@shared/types';
import { ApiError, getOrder } from '../api';
import { Feedback } from '../components/Feedback';
import { Notice } from '../components/Notice';
import { Receipt } from '../components/Ticket';
import { useTexts } from '../i18n';
import { shop } from '../shop';
import type { OrderTracking } from '../types';
import { useLoad } from '../useLoad';
import { usePageTitle } from '../usePageTitle';

const REFRESH_MS = 30_000;

const deliverySteps: OrderStatus[] = ['received', 'preparing', 'prepared', 'handed_over', 'on_the_way', 'delivered'];
const pickupSteps: OrderStatus[] = ['received', 'preparing', 'prepared', 'ready', 'collected'];
const finalStatuses: OrderStatus[] = ['delivered', 'collected', 'cancelled'];

export function TrackingPage() {
    const { number } = useParams();
    const [params] = useSearchParams();
    const token = params.get('token') ?? '';
    return number && token ? <Tracking key={number} number={number} token={token} /> : <FindOrder number={number} />;
}

function FindOrder({ number = '' }: { number?: string }) {
    const { t } = useTexts();
    const navigate = useNavigate();
    const [value, setValue] = useState(number);
    const [token, setToken] = useState('');
    usePageTitle(t.tracking.title);

    function submit(event: FormEvent) {
        event.preventDefault();
        navigate(`/bestellung/${encodeURIComponent(value.trim())}?${new URLSearchParams({ token: token.trim() })}`);
    }

    return (
        <div className="wrap find-order">
            <h1>{t.tracking.title}</h1>
            <p>{t.tracking.intro}</p>
            <form onSubmit={submit}>
                <div className="field">
                    <label htmlFor="number">{t.tracking.number}</label>
                    <input id="number" required value={value} onChange={(event) => setValue(event.target.value)} />
                </div>
                <div className="field">
                    <label htmlFor="token">{t.tracking.code}</label>
                    <input id="token" required value={token} onChange={(event) => setToken(event.target.value)} />
                </div>
                <button type="submit" className="button">
                    {t.tracking.find}
                </button>
            </form>
        </div>
    );
}

/** Route pointillée ; le colis avance d'un point à chaque étape. */
function Road({ order }: { order: OrderTracking }) {
    const steps = order.is_pickup ? pickupSteps : deliverySteps;
    const reached = order.status === 'delivery_failed' ? steps.indexOf('on_the_way') : steps.indexOf(order.status);
    const at = (index: number) => `${2 + (Math.max(index, 0) / (steps.length - 1)) * 96}%`;
    return (
        <div className="road" aria-hidden="true">
            {steps.map((step, index) => (
                <i key={step} className={index <= reached ? 'is-done' : ''} style={{ left: at(index) }} />
            ))}
            <span style={{ left: `clamp(30px, ${at(reached)}, 100% - 30px)` }}>
                <svg viewBox="0 0 60 44" width="60" height="44" fill="none" strokeWidth="3" strokeLinejoin="round">
                    {order.is_pickup ? (
                        <>
                            <path className="van-body" d="M14 14h32l-3 27H17z" />
                            <path className="van-mark" d="M20 28l6-7 5 7 5-7 5 7M23 14V9a7 7 0 0 1 14 0v5" />
                        </>
                    ) : (
                        <>
                            <path className="van-body" d="M3 6h33v28H3z" />
                            <path className="van-cab" d="M36 15h12l9 10v9H36z" />
                            <path className="van-mark" d="M6 24l6-8 6 8 6-8 6 8" />
                            <circle className="van-wheel" cx="15" cy="36" r="6" />
                            <circle className="van-wheel" cx="45" cy="36" r="6" />
                        </>
                    )}
                </svg>
            </span>
        </div>
    );
}

function Tracking({ number, token }: { number: string; token: string }) {
    const { t, dateTime, price } = useTexts();
    const { data, error, retry } = useLoad(`${number}|${token}`, () => getOrder(number, token));
    const [last, setLast] = useState<OrderTracking | null>(null);
    useEffect(() => {
        if (data) setLast(data);
    }, [data]);
    usePageTitle(t.tracking.order(number));

    // Une actualisation ratée ne doit pas effacer le dernier état connu.
    const order = data ?? last;
    const finished = order !== null && finalStatuses.includes(order.status);

    useEffect(() => {
        if (finished) return;
        const timer = setInterval(() => document.visibilityState === 'visible' && retry(), REFRESH_MS);
        return () => clearInterval(timer);
    }, [finished, retry]);

    if (!order) {
        if (!error) return <div className="wrap page-loading" aria-busy="true" />;
        const missing = error instanceof ApiError && [403, 404].includes(error.status);
        return missing ? (
            <>
                <div className="wrap">
                    <Notice>{t.tracking.missing}</Notice>
                </div>
                <FindOrder number={number} />
            </>
        ) : (
            <div className="wrap">
                <Notice action={t.retry} onAction={retry}>
                    {t.tracking.loadError}
                </Notice>
            </div>
        );
    }

    const { status } = order;
    const arrived = status === 'delivered' || status === 'collected';
    const stamp =
        status === 'delivered'
            ? t.tracking.stampDelivered
            : status === 'collected'
              ? t.tracking.stampCollected
              : status === 'cancelled'
                ? t.tracking.stampCancelled
                : null;

    return (
        <div className="wrap tracking">
            <div className="tracking-ticket">
                <Receipt subtitle={t.tracking.order(order.number)}>
                    <ol className="receipt-lines">
                        {order.timeline.map((entry, index) => (
                            <li key={`${entry.status}-${entry.at}`} style={{ animationDelay: `${index * 0.35}s` }}>
                                <b>{t.tracking.status[entry.status]}</b>
                                <time dateTime={entry.at}>{dateTime(entry.at)}</time>
                            </li>
                        ))}
                    </ol>
                    <hr />
                    <dl className="totals">
                        <div>
                            <dt>{t.ticket.total}</dt>
                            <dd>{price(order.total_cents)}</dd>
                        </div>
                    </dl>
                    {stamp ? <p className="stamp">{stamp}</p> : <p className="printing">{t.tracking.printing}</p>}
                </Receipt>
            </div>
            <div>
                <div aria-live="polite">
                    <h1>{t.tracking.status[status]}</h1>
                    <p className="lead">{t.tracking.say[status]}</p>
                </div>
                {status === 'pending_payment' && order.payment_url && (
                    <a href={order.payment_url} className="button">
                        {t.tracking.pay}
                    </a>
                )}
                {(status === 'delivery_failed' || status === 'cancelled') && (
                    <a href={`tel:${shop.phone.replace(/\s/g, '')}`} className="button">
                        {t.tracking.call}, {shop.phone}
                    </a>
                )}
                {order.carrier_tracking_url && !finished && (
                    <a href={order.carrier_tracking_url} target="_blank" rel="noreferrer" className="button-outline">
                        {t.tracking.live}
                    </a>
                )}
                {status !== 'cancelled' && status !== 'pending_payment' && <Road order={order} />}
                {arrived && !order.feedback_given && <Feedback number={number} token={token} />}
                {arrived && order.feedback_given && <p className="feedback">{t.feedback.thanks}</p>}
            </div>
        </div>
    );
}
