import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, createOrder, getQuote } from '../api';
import { toItems, useCart } from '../cart';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { Ticket } from '../components/Ticket';
import { useTexts } from '../i18n';
import type { Texts } from '../i18n/de';
import type { Address, Quote } from '../types';
import { useLoad } from '../useLoad';
import { usePageTitle } from '../usePageTitle';

const inputs = {
    name: { type: 'text', maxLength: 50, autoComplete: 'name', api: 'customer.name' },
    phone: { type: 'tel', maxLength: 30, autoComplete: 'tel', api: 'customer.phone' },
    email: { type: 'email', maxLength: 80, autoComplete: 'email', api: 'customer.email' },
    street: { type: 'text', maxLength: 50, autoComplete: 'street-address', api: 'address.street' },
    postal_code: { type: 'text', maxLength: 5, autoComplete: 'postal-code', api: 'address.postal_code' },
    city: { type: 'text', maxLength: 40, autoComplete: 'address-level2', api: 'address.city' },
} as const;

type Field = keyof typeof inputs;
type Values = Record<Field, string>;
type Errors = Partial<Record<Field, string>>;

const contactFields: Field[] = ['name', 'phone', 'email'];
const addressFields: Field[] = ['street', 'postal_code', 'city'];
const noValues: Values = { name: '', phone: '', email: '', street: '', postal_code: '', city: '' };

/** UUID v4. `crypto.randomUUID` manque en http hors localhost, par exemple sur un téléphone en test. */
function createReference(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

function check(field: Field, value: string, t: Texts): string | undefined {
    const text = value.trim();
    if (!text) return t.checkout.required[field];
    if (field === 'phone' && !/^\+?[\d\s/()-]{6,30}$/.test(text)) return t.checkout.phoneFormat;
    if (field === 'email' && !/^\S+@\S+\.\S+$/.test(text)) return t.checkout.emailFormat;
    if (field === 'postal_code' && !/^\d{5}$/.test(text)) return t.checkout.postalFormat;
    return undefined;
}

export function CheckoutPage() {
    const { t, lang, price, dateTime } = useTexts();
    const { lines, refresh, clear } = useCart();
    const navigate = useNavigate();
    usePageTitle(t.checkout.title);

    const [code, setCode] = useState('');
    const [values, setValues] = useState(noValues);
    const [errors, setErrors] = useState<Errors>({});
    const [address, setAddress] = useState<Address | null>(null);
    const [ageConfirmed, setAgeConfirmed] = useState(false);
    const [failure, setFailure] = useState('');
    const [waitingForPrice, setWaitingForPrice] = useState(false);
    const [sending, setSending] = useState(false);
    const [reference, setReference] = useState(createReference);

    const items = toItems(lines);
    const quote = useLoad<Quote | null>(JSON.stringify([lang, items, code, address]), () =>
        items.length ? getQuote({ items, delivery_option: code || null, address }) : Promise.resolve(null),
    );
    // Pendant un recalcul, l'ancien prix ne doit pas passer pour le bon.
    const currentQuote = quote.loading ? null : quote.data;
    const options = quote.data?.delivery_options ?? [];
    const option = options.find((o) => o.code === code);
    const visible = option?.needs_address === false ? contactFields : [...contactFields, ...addressFields];
    const minAge = Math.max(0, ...lines.map((line) => line.product.min_age ?? 0));

    useEffect(() => {
        if (!quote.data) return;
        refresh(quote.data.items.map((item) => item.product));
        const first = quote.data.delivery_options.find((o) => o.available);
        if (first) setCode((current) => current || first.code);
    }, [quote.data, refresh]);

    /** Le prix de livraison dépend de l'adresse : on la transmet dès qu'elle est complète. */
    function readAddress(): Address | null {
        if (addressFields.some((field) => check(field, values[field], t))) return null;
        return { street: values.street.trim(), postal_code: values.postal_code.trim(), city: values.city.trim() };
    }

    function leave(field: Field) {
        if (values[field]) setErrors((current) => ({ ...current, [field]: check(field, values[field], t) }));
        if (addressFields.includes(field)) setAddress(readAddress());
    }

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (!option || sending) return;

        const found: Errors = {};
        for (const field of visible) {
            const message = check(field, values[field], t);
            if (message) found[field] = message;
        }
        setErrors(found);
        setFailure('');
        setWaitingForPrice(false);
        const firstWrong = visible.find((field) => found[field]);
        if (firstWrong) {
            document.getElementById(firstWrong)?.focus();
            return;
        }
        if (minAge > 0 && !ageConfirmed) {
            setFailure(t.checkout.ageMissing);
            document.getElementById('age')?.focus();
            return;
        }

        const typed = option.needs_address ? readAddress() : null;
        const priced = !option.needs_address || JSON.stringify(typed) === JSON.stringify(address);
        if (!priced) setAddress(typed);
        if (!priced || !currentQuote || currentQuote.delivery_cents === null) {
            // Le client doit voir le total final avant de s'engager.
            setWaitingForPrice(true);
            return;
        }
        if (currentQuote.problems.length > 0) return;

        setSending(true);
        try {
            const order = await createOrder({
                items,
                delivery_option: option.code,
                customer: { name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim() },
                address: typed,
                age_confirmed: minAge > 0 && ageConfirmed,
                expected_total_cents: currentQuote.total_cents,
                client_reference: reference,
            });
            clear();
            if (order.payment_url) {
                window.location.assign(order.payment_url);
            } else {
                navigate(`/bestellung/${order.number}?${new URLSearchParams({ token: order.tracking_token })}`, {
                    replace: true,
                });
            }
        } catch (error) {
            setSending(false);
            // Réponse reçue : cet essai est clos. Sans réponse, la commande existe peut-être déjà.
            if (error instanceof ApiError) setReference(createReference());
            if (error instanceof ApiError && error.status === 409) {
                setFailure(t.checkout.totalChanged);
                quote.retry();
                return;
            }
            if (!(error instanceof ApiError) || error.status !== 422) {
                setFailure(t.checkout.failed);
                return;
            }
            const fromServer: Errors = {};
            const known = new Set<string>();
            for (const field of visible) {
                known.add(inputs[field].api);
                const message = error.errors[inputs[field].api]?.[0];
                if (message) fromServer[field] = message;
            }
            setErrors(fromServer);
            const others = Object.entries(error.errors).filter(([key]) => !known.has(key));
            setFailure(
                others.map(([, messages]) => messages[0]).join(' ') ||
                    (Object.keys(fromServer).length ? '' : t.checkout.failed),
            );
        }
    }

    if (sending && lines.length === 0) return <div className="wrap page-loading" aria-busy="true" />;
    if (lines.length === 0) {
        return (
            <div className="wrap">
                <Notice action={t.ticket.choose} onAction={() => navigate('/')}>
                    {t.ticket.empty}
                </Notice>
            </div>
        );
    }

    const problems = currentQuote?.problems.filter((p) => !lines.some((l) => l.product.slug === p.product_slug)) ?? [];

    const showWaiting = waitingForPrice && !failure && !quote.error;

    return (
        <div className="wrap checkout">
            <Link to="/" className="back">
                <Icon name="previous" />
                {t.checkout.back}
            </Link>
            <h1>{t.checkout.title}</h1>
            <form className="checkout-grid" onSubmit={submit} noValidate>
                <div>
                    <fieldset className="delivery">
                        <legend>{t.checkout.how}</legend>
                        {options.map((o) => (
                            <label key={o.code} className={`delivery-option ${o.available ? '' : 'is-unavailable'}`}>
                                <input
                                    type="radio"
                                    name="delivery"
                                    disabled={!o.available}
                                    checked={o.code === code}
                                    onChange={() => setCode(o.code)}
                                />
                                <span>
                                    <b>{o.name}</b>
                                    {o.available ? o.description : o.reason}
                                    {o.available && o.collection_at && (
                                        <small>{t.checkout.collection(dateTime(o.collection_at))}</small>
                                    )}
                                </span>
                                <strong>
                                    {!o.available
                                        ? null
                                        : o.price_cents === null
                                          ? t.ticket.deliveryNeedsAddress
                                          : o.price_cents === 0
                                            ? t.ticket.free
                                            : price(o.price_cents)}
                                </strong>
                            </label>
                        ))}
                    </fieldset>
                    <fieldset className="contact">
                        <legend>{t.checkout.contact}</legend>
                        {visible.map((field) => (
                            <div
                                key={field}
                                className={`field ${field === 'postal_code' || field === 'city' ? 'half' : ''}`}
                            >
                                <label htmlFor={field}>{t.checkout.fields[field]}</label>
                                <input
                                    id={field}
                                    type={inputs[field].type}
                                    autoComplete={inputs[field].autoComplete}
                                    maxLength={inputs[field].maxLength}
                                    inputMode={field === 'postal_code' ? 'numeric' : undefined}
                                    value={values[field]}
                                    aria-invalid={Boolean(errors[field])}
                                    aria-describedby={errors[field] ? `${field}-error` : undefined}
                                    onChange={(event) => {
                                        setValues({ ...values, [field]: event.target.value });
                                        setErrors({ ...errors, [field]: undefined });
                                    }}
                                    onBlur={() => leave(field)}
                                />
                                {errors[field] && (
                                    <p id={`${field}-error`} className="field-error">
                                        {errors[field]}
                                    </p>
                                )}
                            </div>
                        ))}
                    </fieldset>
                    {minAge > 0 && (
                        <label className="age">
                            <input
                                id="age"
                                type="checkbox"
                                checked={ageConfirmed}
                                onChange={(event) => {
                                    setAgeConfirmed(event.target.checked);
                                    setFailure('');
                                }}
                            />
                            {t.checkout.age(minAge)}
                        </label>
                    )}
                    <p className="checkout-note">{t.checkout.payment}</p>
                </div>
                <aside className="ticket-column">
                    <Ticket delivery={{ name: option?.name ?? t.ticket.delivery, quote: currentQuote }}>
                        <div role="alert">
                            {problems.map((p) => (
                                <p key={p.message} className="receipt-problem">
                                    {p.message}
                                </p>
                            ))}
                            {failure && <p className="receipt-problem">{failure}</p>}
                            {showWaiting && <p className="receipt-notice">{t.checkout.priceChecking}</p>}
                        </div>
                        {Boolean(quote.error) && (
                            <Notice action={t.retry} onAction={quote.retry}>
                                {t.checkout.priceError}
                            </Notice>
                        )}
                        <p className="legal">
                            {t.checkout.legalBefore}
                            <Link to="/agb" target="_blank">
                                {t.checkout.terms}
                            </Link>
                            {t.checkout.legalBetween}
                            <Link to="/widerruf" target="_blank">
                                {t.checkout.withdrawal}
                            </Link>
                            {t.checkout.legalAfter}
                        </p>
                        <button
                            type="submit"
                            className="button wide"
                            disabled={sending || !option?.available || Boolean(currentQuote?.problems.length)}
                        >
                            {sending ? t.checkout.sending : t.checkout.order}
                        </button>
                    </Ticket>
                </aside>
            </form>
        </div>
    );
}
