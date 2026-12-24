import { useState, type FormEvent } from 'react';
import { ApiError, withdraw } from '../api';
import { useTexts } from '../i18n';
import { shop } from '../shop';
import { usePageTitle } from '../usePageTitle';

const fields = [
    { name: 'name', type: 'text', autoComplete: 'name', api: 'name' },
    { name: 'number', type: 'text', autoComplete: 'off', api: 'order_number' },
    { name: 'email', type: 'email', autoComplete: 'email', api: 'email' },
] as const;
type Field = (typeof fields)[number]['name'];
type Errors = Partial<Record<Field, string>>;

/** Rétractation en deux étapes, sans compte (§ 356a BGB). */
export function WithdrawalPage() {
    const { t, dateTime } = useTexts();
    const [values, setValues] = useState({ name: '', number: '', email: '', products: '' });
    const [errors, setErrors] = useState<Errors>({});
    const [step, setStep] = useState<'form' | 'check' | 'sending' | 'failed'>('form');
    const [receivedAt, setReceivedAt] = useState('');
    usePageTitle(t.withdrawal.title);

    function start(event: FormEvent) {
        event.preventDefault();
        const found: Errors = {};
        if (!values.name.trim()) found.name = t.checkout.required.name;
        if (!values.number.trim()) found.number = t.withdrawal.numberRequired;
        if (!values.email.trim()) found.email = t.checkout.required.email;
        else if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) found.email = t.checkout.emailFormat;
        setErrors(found);
        const first = fields.find((field) => found[field.name]);
        if (first) document.getElementById(`withdrawal-${first.name}`)?.focus();
        else setStep('check');
    }

    async function confirm() {
        setStep('sending');
        try {
            const receipt = await withdraw({
                name: values.name.trim(),
                order_number: values.number.trim(),
                email: values.email.trim(),
                comment: values.products.trim() || null,
            });
            setReceivedAt(receipt.received_at);
        } catch (error) {
            const found: Errors = {};
            if (error instanceof ApiError) {
                for (const field of fields) {
                    const message = error.errors[field.api]?.[0];
                    if (message) found[field.name] = message;
                }
            }
            setErrors(found);
            setStep(Object.keys(found).length ? 'form' : 'failed');
        }
    }

    if (receivedAt) {
        return (
            <div className="wrap withdrawal" role="status">
                <h1>{t.withdrawal.done}</h1>
                <p>{t.withdrawal.received(dateTime(receivedAt))}</p>
            </div>
        );
    }

    if (step !== 'form') {
        return (
            <div className="wrap withdrawal">
                <h1>{t.withdrawal.check}</h1>
                <p>{t.withdrawal.statement}</p>
                <dl>
                    {fields.map(({ name }) => (
                        <div key={name}>
                            <dt>{t.withdrawal[name]}</dt>
                            <dd>{values[name]}</dd>
                        </div>
                    ))}
                    <div>
                        <dt>{t.withdrawal.products}</dt>
                        <dd>{values.products.trim() || t.withdrawal.whole}</dd>
                    </div>
                </dl>
                {step === 'failed' && (
                    <p role="alert" className="field-error">
                        {t.withdrawal.failed} <a href={`mailto:${shop.email}`}>{shop.email}</a>
                    </p>
                )}
                <div className="product-actions">
                    <button type="button" className="button" disabled={step === 'sending'} onClick={confirm}>
                        {t.withdrawal.confirm}
                    </button>
                    <button type="button" className="button-outline" onClick={() => setStep('form')}>
                        {t.withdrawal.edit}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="wrap withdrawal">
            <h1>{t.withdrawal.title}</h1>
            <p>{t.withdrawal.intro}</p>
            <form onSubmit={start} noValidate>
                {fields.map(({ name, type, autoComplete }) => (
                    <div key={name} className="field">
                        <label htmlFor={`withdrawal-${name}`}>{t.withdrawal[name]}</label>
                        <input
                            id={`withdrawal-${name}`}
                            type={type}
                            autoComplete={autoComplete}
                            value={values[name]}
                            aria-invalid={Boolean(errors[name])}
                            aria-describedby={errors[name] ? `withdrawal-${name}-error` : undefined}
                            onChange={(event) => {
                                setValues({ ...values, [name]: event.target.value });
                                setErrors({ ...errors, [name]: undefined });
                            }}
                        />
                        {errors[name] && (
                            <p id={`withdrawal-${name}-error`} className="field-error">
                                {errors[name]}
                            </p>
                        )}
                    </div>
                ))}
                <div className="field">
                    <label htmlFor="withdrawal-products">{t.withdrawal.products}</label>
                    <textarea
                        id="withdrawal-products"
                        rows={3}
                        maxLength={1000}
                        value={values.products}
                        onChange={(event) => setValues({ ...values, products: event.target.value })}
                    />
                </div>
                <button type="submit" className="button">
                    {t.withdrawal.start}
                </button>
            </form>
        </div>
    );
}
