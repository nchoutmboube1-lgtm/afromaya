import { useState, type FormEvent } from 'react';
import { sendFeedback } from '../api';
import { useTexts } from '../i18n';

export function Feedback({ number, token }: { number: string; token: string }) {
    const { t } = useTexts();
    const [rating, setRating] = useState(0);
    const [issue, setIssue] = useState<boolean | null>(null);
    const [comment, setComment] = useState('');
    const [state, setState] = useState<'idle' | 'incomplete' | 'sending' | 'sent' | 'error'>('idle');

    if (state === 'sent') {
        return (
            <p className="feedback" role="status">
                {t.feedback.thanks}
            </p>
        );
    }

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (!rating || issue === null) {
            setState('incomplete');
            return;
        }
        setState('sending');
        try {
            await sendFeedback(number, token, { rating, issue: issue ? 'problem' : null, comment: issue ? comment.trim() : '' });
            setState('sent');
        } catch {
            setState('error');
        }
    }

    return (
        <form className="feedback" onSubmit={submit}>
            <h2>{t.feedback.title}</h2>
            <div className="stars" role="group" aria-label={t.feedback.rating}>
                {[1, 2, 3, 4, 5].map((star) => (
                    <button
                        key={star}
                        type="button"
                        className={star <= rating ? 'is-on' : ''}
                        aria-pressed={star === rating}
                        aria-label={t.feedback.star(star)}
                        onClick={() => setRating(star)}
                    >
                        <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                                d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinejoin="round"
                            />
                        </svg>
                    </button>
                ))}
            </div>
            <div className="choices">
                <button type="button" aria-pressed={issue === false} onClick={() => setIssue(false)}>
                    {t.feedback.fine}
                </button>
                <button type="button" aria-pressed={issue === true} onClick={() => setIssue(true)}>
                    {t.feedback.problem}
                </button>
            </div>
            {issue && (
                <div className="field">
                    <label htmlFor="problem">{t.feedback.what}</label>
                    <textarea
                        id="problem"
                        rows={3}
                        maxLength={1000}
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                    />
                </div>
            )}
            {state === 'incomplete' && (!rating || issue === null) && <p role="alert">{t.feedback.incomplete}</p>}
            {state === 'error' && <p role="alert">{t.feedback.failed}</p>}
            <button type="submit" className="button" disabled={state === 'sending'}>
                {t.feedback.send}
            </button>
        </form>
    );
}
