import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTexts } from '../i18n';
import { Icon } from './Icon';

const SEARCH_DELAY_MS = 300;

/** `live` cherche pendant la frappe ; sinon la recherche part à la validation. */
export function Search({ live = false, onSearch }: { live?: boolean; onSearch?: () => void }) {
    const { t } = useTexts();
    const id = useId();
    const [params] = useSearchParams();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const applied = pathname === '/' ? (params.get('q') ?? '') : '';
    const [text, setText] = useState(applied);
    const timer = useRef<number>(undefined);

    // Le bouton « tout afficher » ou « retour » change la recherche sans passer par le champ.
    useEffect(() => setText((current) => (current.trim() === applied ? current : applied)), [applied]);
    // Quitter la page annule une recherche encore en attente.
    useEffect(() => () => clearTimeout(timer.current), [pathname]);

    function apply(value: string) {
        clearTimeout(timer.current);
        const q = value.trim();
        if (q === applied) return;
        navigate(q ? `/?${new URLSearchParams({ q })}` : '/', { replace: pathname === '/' && applied !== '' });
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        apply(text);
        onSearch?.();
    }

    return (
        <form className="search" role="search" onSubmit={submit}>
            <Icon name="search" />
            <label htmlFor={id} className="visually-hidden">
                {t.nav.search}
            </label>
            <input
                id={id}
                type="search"
                value={text}
                placeholder={t.nav.searchHint}
                onChange={(event) => {
                    const { value } = event.target;
                    setText(value);
                    clearTimeout(timer.current);
                    if (live) timer.current = window.setTimeout(() => apply(value), SEARCH_DELAY_MS);
                }}
            />
        </form>
    );
}
