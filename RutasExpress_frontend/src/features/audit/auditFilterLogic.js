export const EMPTY_FILTERS = { user: "", type: "", status: "", from: "", to: "" };

export const EVENT_TYPE_LABEL = {
    SHIPMENT_CREATED: "Creación del envío",
    STATUS_CHANGED: "Cambio de estado",
};

export function countActiveFilters(filters) {
    return Object.values(filters).filter(Boolean).length;
}

export function applyAuditFilters(events, f) {
    const from = f.from ? new Date(`${f.from}T00:00:00`).getTime() : null; // día local
    const to = f.to ? new Date(`${f.to}T23:59:59.999`).getTime() : null;
    return events.filter((e) => {
        if (f.user && e.performedByUserId !== f.user) return false;
        if (f.type && e.eventType !== f.type) return false;
        if (f.status && e.toStatus !== f.status) return false;
        const t = new Date(e.timestamp).getTime();
        if (from !== null && t < from) return false;
        if (to !== null && t > to) return false;
        return true;
    });
}

export function trackingCodesByActivity(events) {
    const last = new Map();
    for (const e of events) {
        const t = new Date(e.timestamp).getTime();
        if (!last.has(e.trackingCode) || t > last.get(e.trackingCode)) last.set(e.trackingCode, t);
    }
    return [...last.entries()].sort((a, b) => b[1] - a[1]).map(([code]) => code);
}
