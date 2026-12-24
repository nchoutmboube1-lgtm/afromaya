import { useCallback, useEffect, useState } from 'react';

type State<T> = { data: T | null; error: unknown; loading: boolean };

/** Charge une ressource, ignore la réponse précédente quand `key` change. */
export function useLoad<T>(key: string, load: () => Promise<T>) {
    const [state, setState] = useState<State<T>>({ data: null, error: null, loading: true });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let current = true;
        setState((previous) => ({ ...previous, error: null, loading: true }));
        load().then(
            (data) => {
                if (current) setState({ data, error: null, loading: false });
            },
            (error) => {
                if (current) setState({ data: null, error, loading: false });
            },
        );
        return () => {
            current = false;
        };
        // `load` est recréé à chaque rendu : `key` décrit ce qu'il charge.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, attempt]);

    const retry = useCallback(() => setAttempt((n) => n + 1), []);
    return { ...state, retry };
}
