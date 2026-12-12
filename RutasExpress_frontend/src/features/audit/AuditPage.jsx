import { useState, useMemo, useRef, useEffect } from "react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { StatusBadge } from "../../ui/StatusBadge";
import { SearchInput } from "../../ui/SearchInput";
import { AsyncNotice } from "../../ui/AsyncNotice";
import { PackageIcon, FilterIcon, DownloadIcon, CheckIcon, ClockIcon } from "../../ui/Icons";
import { AuditEventCard } from "./AuditEventCard";
import { AuditFilterPanel } from "./AuditFilterPanel";
import {
    EMPTY_FILTERS,
    EVENT_TYPE_LABEL,
    applyAuditFilters,
    countActiveFilters,
    trackingCodesByActivity,
} from "./auditFilterLogic";
import { STATUS_LABEL } from "../shipments/shipmentStatus";
import { formatDateTime } from "../../utils/formatDateTime";
import { formatDateLabel, dayKey } from "../../utils/formatDateLabel";
import { toCsv, downloadCsv } from "../../utils/exportCsv";
import { useAsyncData } from "../../hooks/useAsyncData";
import { getAuditTimeline } from "../../services/auditService";
import { getUserName } from "../../services/usersService";

const byTimeAsc = (a, b) => new Date(a.timestamp) - new Date(b.timestamp);

const CSV_COLUMNS = [
    { header: "Código de envío", value: (e) => e.trackingCode },
    { header: "Evento", value: (e) => EVENT_TYPE_LABEL[e.eventType] ?? e.eventType },
    { header: "Estado anterior", value: (e) => (e.fromStatus ? STATUS_LABEL[e.fromStatus] ?? e.fromStatus : "") },
    { header: "Estado nuevo", value: (e) => STATUS_LABEL[e.toStatus] ?? e.toStatus },
    { header: "Usuario", value: (e) => getUserName(e.performedByUserId) },
    { header: "ID de usuario", value: (e) => e.performedByUserId },
    { header: "Fecha y hora (local)", value: (e) => new Date(e.timestamp).toLocaleString("es-CL") },
    { header: "Fecha y hora (UTC)", value: (e) => e.timestamp },
];

export function AuditPage() {
    const { data, loading, error, reload } = useAsyncData(() => getAuditTimeline({ limit: 1000 }), []);
    const allEvents = useMemo(() => data ?? [], [data]);

    const [query, setQuery] = useState("");
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [pickedId, setPickedId] = useState(null);
    const [verifiedShipmentIds, setVerifiedShipmentIds] = useState(() => new Set());
    const [exportNote, setExportNote] = useState(null);
    const noteTimer = useRef(null);

    useEffect(() => () => clearTimeout(noteTimer.current), []);

    const activeFilters = countActiveFilters(filters);
    const filteredEvents = useMemo(() => applyAuditFilters(allEvents, filters), [allEvents, filters]);
    const userIds = useMemo(
        () => [...new Set(allEvents.map((e) => e.performedByUserId).filter(Boolean))],
        [allEvents]
    );
    const filteredIds = useMemo(() => {
        const q = query.trim().toLowerCase();
        const codes = trackingCodesByActivity(filteredEvents);
        return q === "" ? codes : codes.filter((code) => code.toLowerCase().includes(q));
    }, [filteredEvents, query]);

    const selectedId = filteredIds.includes(pickedId) ? pickedId : (filteredIds[0] ?? null);

    const events = useMemo(
        () => filteredEvents.filter((e) => e.trackingCode === selectedId).sort(byTimeAsc),
        [filteredEvents, selectedId]
    );

    const shipmentHistory = useMemo(
        () => allEvents.filter((e) => e.trackingCode === selectedId),
        [allEvents, selectedId]
    );

    const groupedByDay = useMemo(() => {
        const groups = [];
        for (const event of events) {
            const key = dayKey(event.timestamp);
            let group = groups.find((g) => g.key === key);
            if (!group) {
                group = { key, label: formatDateLabel(event.timestamp), events: [] };
                groups.push(group);
            }
            group.events.push(event);
        }
        return groups;
    }, [events]);

    const lastEvent = events[events.length - 1];
    const isDelivered = shipmentHistory.some((e) => e.toStatus === "ENTREGADO");
    const isCancelled = shipmentHistory.some((e) => e.toStatus === "CANCELADO");
    const isFinal = isDelivered || isCancelled;
    const isVerified = verifiedShipmentIds.has(selectedId);

    function toggleVerifyShipment() {
        setVerifiedShipmentIds((prev) => {
            const next = new Set(prev);
            next.has(selectedId) ? next.delete(selectedId) : next.add(selectedId);
            return next;
        });
    }

    function flash(text) {
        clearTimeout(noteTimer.current);
        setExportNote(text);
        noteTimer.current = setTimeout(() => setExportNote(null), 4000);
    }

    function handleExport() {
        if (filteredEvents.length === 0) return;
        const rows = [...filteredEvents].sort(
            (a, b) => a.trackingCode.localeCompare(b.trackingCode) || byTimeAsc(a, b)
        );
        const day = new Date().toLocaleDateString("sv-SE"); // AAAA-MM-DD en hora local
        downloadCsv(`auditoria_${day}.csv`, toCsv(CSV_COLUMNS, rows));
        flash(`${rows.length === 1 ? "Se exportó 1 evento" : `Se exportaron ${rows.length} eventos`} a auditoria_${day}.csv`);
    }

    return (
        <div className="rex-audit-page">
            <header className="rex-audit-page__header rex-page-header">
                <div>
                    <h1 className="rex-audit-page__title">Auditoría</h1>
                    <p className="rex-audit-page__subtitle">
                        Historial completo de eventos por envío
                    </p>
                </div>
                <div className="rex-audit-page__actions">
                    <Button variant="outline" size="sm"
                        icon={<FilterIcon size={14} />} aria-expanded={showFilters}
                        onClick={() => setShowFilters((v) => !v)} >
                        Filtrar
                        {activeFilters > 0 && <span className="rex-audit-page__badge">{activeFilters}</span>}
                    </Button>
                    <Button variant="outline" size="sm"
                        icon={<DownloadIcon size={14} />}
                        disabled={loading || filteredEvents.length === 0}
                        onClick={handleExport}>
                        Exportar auditoría
                    </Button>
                </div>
            </header>

            {showFilters && <AuditFilterPanel filters={filters} onChange={setFilters} userIds={userIds} />}

            {activeFilters > 0 && (
                <p className="rex-audit-page__note">
                    Mostrando {filteredEvents.length} de {allEvents.length} eventos con los filtros aplicados.
                </p>
            )}
            {exportNote && <p className="rex-audit-page__note rex-audit-page__note--ok" role="status">{exportNote}</p>}

            <AsyncNotice loading={loading && !data} error={error} onRetry={reload}>

            <Card padding="lg">
                <div className="rex-audit-selector__label">SELECCIONAR ENVÍO</div>
                <SearchInput value={query} onChange={setQuery} placeholder="Buscar por código de envío..."/>
                <div className="rex-audit-selector__pills">
                    {filteredIds.length === 0 && (
                        <p className="rex-audit-selector__empty">Sin resultados.</p>
                    )}
                    {filteredIds.map((id) => (
                        <button key={id} type="button" onClick={() => setPickedId(id)}
                            className={`rex-audit-selector__pill ${selectedId === id ? "rex-audit-selector__pill--active" : ""}`}>
                            {id}
                        </button>
                    ))}
                </div>
            </Card>

            {selectedId && (
                <>
                    <div className="rex-audit-summary">
                        <div className="rex-audit-summary__icon">
                            <PackageIcon size={22} />
                        </div>
                        <div className="rex-audit-summary__main">
                            <div className="rex-audit-summary__code">
                                {selectedId}
                            </div>
                            <div className="rex-audit-summary__count">
                                {events.length} eventos registrados ·{" "}
                                {lastEvent ? STATUS_LABEL[lastEvent.toStatus] : "Sin eventos"}
                            </div>
                        </div>
                        {lastEvent && (
                            <div className="rex-audit-summary__last">
                                <div className="rex-audit-summary__last-label">Último evento</div>
                                <div className="rex-audit-summary__last-time">
                                    {formatDateTime(lastEvent.timestamp)}
                                </div>
                            </div>
                        )}

                        {isFinal && (
                            <div className="rex-audit-summary__verify">
                                {isVerified ? (
                                    <StatusBadge label="✓ Auditoría verificada" tone="success" />
                                ) : (
                                    <Button variant="primary" size="sm" onClick={toggleVerifyShipment}>
                                        Verificar auditoría
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>

                    {!isFinal && (
                        <p className="rex-audit-verify-hint">
                            La verificación estará disponible cuando el envío llegue a un estado final (Entregado o Cancelado).
                        </p>
                    )}

                    <div className="rex-audit-timeline">
                        {groupedByDay.map((group) => (
                            <div key={group.key} className="rex-audit-day-group">
                                <div className="rex-audit-day-group__label">{group.label}</div>
                                {group.events.map((event) => (
                                    <AuditEventCard key={event.id} event={event} isLast={event.id === lastEvent?.id}/>
                                ))}
                            </div>
                        ))}

                        <div className="rex-audit-end-marker">
                            <div
                                className={`rex-audit-end-marker__icon ${isDelivered
                                        ? "rex-audit-end-marker__icon--done"
                                        : isCancelled
                                            ? "rex-audit-end-marker__icon--cancelled"
                                            : ""}`}>
                                {isDelivered ? <CheckIcon size={16} /> : <ClockIcon size={16} />}
                            </div>
                            <span className="rex-audit-end-marker__text">
                                {isDelivered
                                    ? "Envío completado ✓"
                                    : isCancelled
                                        ? "Envío cancelado"
                                        : "Envío en curso…"}
                            </span>
                        </div>
                    </div>
                </>
            )}
            </AsyncNotice>
        </div>
    );
}