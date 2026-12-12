import { Button } from "./Button";

export function AsyncNotice({ loading, error, onRetry, children }) {
    if (error) {
        return (
            <div className="rex-shipments-page__empty">
                <p>No se pudieron cargar los datos.</p>
                {onRetry && (
                    <Button variant="outline" size="sm" onClick={onRetry}>
                        Reintentar
                    </Button>
                )}
            </div>
        );
    }
    if (loading) return <p className="rex-shipments-page__empty">Cargando…</p>;
    return children;
}
