import { Button } from "../../ui/Button";
import { STATUS_LABEL } from "../shipments/shipmentStatus";
import { getUserName } from "../../services/usersService";
import { EMPTY_FILTERS, EVENT_TYPE_LABEL, countActiveFilters } from "./auditFilterLogic";
import "./AuditFilterPanel.css";

export function AuditFilterPanel({ filters, onChange, userIds }) {
    const active = countActiveFilters(filters);
    const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });

    return (
        <div className="rex-audit-filters" role="group" aria-label="Filtros de auditoría">
            <label className="rex-audit-filters__field">
                <span className="rex-audit-filters__label">Usuario</span>
                <select value={filters.user} onChange={set("user")}>
                    <option value="">Todos</option>
                    {userIds.map((id) => (
                        <option key={id} value={id}>
                            {getUserName(id)}
                        </option>
                    ))}
                </select>
            </label>

            <label className="rex-audit-filters__field">
                <span className="rex-audit-filters__label">Tipo de evento</span>
                <select value={filters.type} onChange={set("type")}>
                    <option value="">Todos</option>
                    {Object.entries(EVENT_TYPE_LABEL).map(([value, label]) => (
                        <option key={value} value={value}>
                            {label}
                        </option>
                    ))}
                </select>
            </label>

            <label className="rex-audit-filters__field">
                <span className="rex-audit-filters__label">Estado resultante</span>
                <select value={filters.status} onChange={set("status")}>
                    <option value="">Todos</option>
                    {Object.entries(STATUS_LABEL).map(([value, label]) => (
                        <option key={value} value={value}>
                            {label}
                        </option>
                    ))}
                </select>
            </label>

            <label className="rex-audit-filters__field">
                <span className="rex-audit-filters__label">Desde</span>
                <input type="date" value={filters.from} max={filters.to || undefined} onChange={set("from")} />
            </label>

            <label className="rex-audit-filters__field">
                <span className="rex-audit-filters__label">Hasta</span>
                <input type="date" value={filters.to} min={filters.from || undefined} onChange={set("to")} />
            </label>

            <div className="rex-audit-filters__actions">
                <Button variant="outline" size="sm" disabled={active === 0} onClick={() => onChange(EMPTY_FILTERS)}>
                    Limpiar filtros
                </Button>
            </div>
        </div>
    );
}
