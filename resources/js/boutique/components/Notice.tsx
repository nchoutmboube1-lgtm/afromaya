import type { ReactNode } from 'react';

export function Notice({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
    return (
        <div className="notice" role="status">
            <p>{children}</p>
            {action && (
                <button type="button" className="button" onClick={onAction}>
                    {action}
                </button>
            )}
        </div>
    );
}
