import { useCallback, useEffect, useState } from 'react';

type State<T> = { data: T | null; error: unknown; loading: boolean };

/** Charge une ressource, annule la requête précédente quand `key` change. */
export function useLoad<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
    const [state, setState] = useState<State<T>>({ data: null, error: null, loading: true });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        setState((previous) => ({ ...previous, error: null, loading: true }));
        load(controller.signal).then(
            (data) => {
                if (!controller.signal.aborted) setState({ data, error: null, loading: false });
            },
            (error) => {
                if (!controller.signal.aborted) setState({ data: null, error, loading: false });
            },
        );
        return () => controller.abort();
        // `load` est recréé à chaque rendu : `key` décrit ce qu'il charge.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, attempt]);

    const retry = useCallback(() => setAttempt((n) => n + 1), []);
    return { ...state, retry };
}
