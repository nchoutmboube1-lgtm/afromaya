import { useEffect, useRef, type ReactNode } from 'react';
import { useTexts } from '../i18n';

interface Props {
    side: 'left' | 'right';
    label: string;
    open: boolean;
    onClose: () => void;
    children: ReactNode;
}

/** Panneau qui glisse depuis un bord. `<dialog>` garde le clavier dedans et rend le focus à la fermeture. */
export function Drawer({ side, label, open, onClose, children }: Props) {
    const { t } = useTexts();
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        if (open) dialog.current?.showModal();
        else dialog.current?.close();
    }, [open]);

    return (
        <dialog
            ref={dialog}
            className={`drawer drawer-${side}`}
            aria-label={label}
            onClose={onClose}
            onClick={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            {open && (
                <div className="drawer-content">
                    <button type="button" className="pill" onClick={onClose}>
                        {t.nav.close}
                    </button>
                    {children}
                </div>
            )}
        </dialog>
    );
}
