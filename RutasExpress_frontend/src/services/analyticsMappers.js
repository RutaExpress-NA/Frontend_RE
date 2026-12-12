
export const ACTIVE_STATUSES = ["CREADO", "ACEPTADO", "EN_BODEGA", "EN_RUTA"];
export const ALL_STATUSES = [...ACTIVE_STATUSES, "ENTREGADO", "CANCELADO"];

export function rangeToHours(range) {
    const m = /^last(\d{1,3})([hd])$/i.exec(String(range ?? "").trim());
    if (!m) return 24;
    const n = Number(m[1]);
    return m[2].toLowerCase() === "d" ? n * 24 : n;
}

const pad = (n) => String(n).padStart(2, "0");

export function buildSeries(points, range, now = new Date()) {
    const hours = rangeToHours(range);
    const byHour = new Map();
    for (const p of points ?? []) {
        const d = new Date(p.hour);
        if (Number.isNaN(d.getTime())) continue;
        d.setMinutes(0, 0, 0);
        byHour.set(d.getTime(), (byHour.get(d.getTime()) ?? 0) + (p.shipments ?? p.count ?? 0));
    }

    const end = new Date(now);
    end.setMinutes(0, 0, 0);

    if (hours <= 48) {
        const out = [];
        for (let i = hours - 1; i >= 0; i--) {
            const t = new Date(end.getTime() - i * 3600_000);
            out.push({ label: `${pad(t.getHours())}:00`, value: byHour.get(t.getTime()) ?? 0 });
        }
        return out;
    }

    const days = Math.ceil(hours / 24);
    const perDay = new Map();
    for (const [ms, n] of byHour) {
        const d = new Date(ms);
        const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        perDay.set(key, (perDay.get(key) ?? 0) + n);
    }
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(end);
        d.setDate(d.getDate() - i);
        const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        out.push({ label: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`, value: perDay.get(key) ?? 0 });
    }
    return out;
}

export function mapKpis(resp, now = new Date()) {
    const active = {};
    ALL_STATUSES.forEach((s) => (active[s] = 0));
    Object.entries(resp?.activeByStatus ?? {}).forEach(([k, v]) => {
        if (k in active) active[k] = v;
    });
    active.ENTREGADO = resp?.delivered ?? 0;
    active.CANCELADO = resp?.cancelled ?? 0;

    const inProcess = ACTIVE_STATUSES.reduce((sum, s) => sum + active[s], 0);
    const lead = resp?.avgLeadTimeMinutes;

    return {
        range: resp?.range,
        since: resp?.since,
        created: resp?.shipmentsCreated ?? 0,
        delivered: active.ENTREGADO,
        cancelled: active.CANCELADO,
        inProcess,
        byStatus: active,
        avgLeadTimeMinutes: typeof lead === "number" ? Math.round(lead) : null,
        series: buildSeries(resp?.shipmentsPerHour, resp?.range, now),
    };
}

export function mapTopServices(resp) {
    return (resp?.services ?? []).map((s) => ({
        name: s.serviceName,
        count: s.shipments,
    }));
}

export function mapAuditEvent(e) {
    return {
        id: e.eventId,
        shipmentId: e.shipmentId,
        trackingCode: e.trackingCode ?? String(e.shipmentId),
        eventType: e.eventType,
        fromStatus: e.previousStatus ?? null,
        toStatus: e.newStatus,
        performedByUserId: e.performedBy,
        timestamp: e.occurredAt,
    };
}

export function mapAuditTimeline(list) {
    return (list ?? []).map(mapAuditEvent);
}

const MOCK_FACTOR = { 24: 1, 168: 4.3, 720: 15.5 };
const MOCK_LEAD_TIME = { 24: 0, 168: 9, 720: 17 }; // minutos extra respecto a la foto de 24 h

function mockFactor(hours) {
    if (MOCK_FACTOR[hours]) return MOCK_FACTOR[hours];
    return Math.max(1, hours / 24) * 0.9;
}

export function mockToKpiResponse(mock, range = "last24h", now = new Date()) {
    const hours = rangeToHours(range);
    const f = mockFactor(hours);
    const scale = (n) => Math.round((n ?? 0) * f);
    const { activeByStatus = {}, shipmentsPerHour = [] } = mock;
    const { ENTREGADO = 0, CANCELADO = 0, ...rest } = activeByStatus;

    const active = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, scale(v)]));
    const delivered = scale(ENTREGADO);
    const cancelled = scale(CANCELADO);

    const base = shipmentsPerHour.length ? shipmentsPerHour.map((p) => p.count) : [5];
    const end = new Date(now);
    end.setMinutes(0, 0, 0);
    const points = [];
    for (let i = hours - 1; i >= 0; i--) {
        const t = new Date(end.getTime() - i * 3600_000);
        const idx = hours - 1 - i;
        const wave = ((idx * 7) % 5) - 2; // -2..2, siempre igual
        const value = Math.max(0, base[idx % base.length] + wave);
        points.push({ hour: t.toISOString(), shipments: value });
    }

    const created = points.reduce((a, p) => a + p.shipments, 0);
    const lead = mock.avgLeadTimeMinutes;
    return {
        range,
        since: new Date(end.getTime() - hours * 3600_000).toISOString(),
        shipmentsCreated: Math.max(created, delivered + cancelled + Object.values(active).reduce((a, b) => a + b, 0)),
        delivered,
        cancelled,
        activeByStatus: active,
        avgLeadTimeMinutes: lead == null ? null : lead + (MOCK_LEAD_TIME[hours] ?? 0),
        shipmentsPerHour: points,
    };
}

export function mockToTopServicesResponse(mock, range = "last7d") {
    const f = mockFactor(rangeToHours(range));
    return {
        services: (mock.topServices ?? []).map((s) => ({ serviceName: s.name, shipments: Math.round(s.count * f) })),
    };
}

export function mockToAuditResponse(auditMock, shipmentsMock) {
    const codeOf = new Map(shipmentsMock.map((s) => [s.id, s.trackingCode]));
    return auditMock.map((e) => ({
        eventId: e.id,
        shipmentId: e.shipmentId,
        trackingCode: codeOf.get(e.shipmentId) ?? e.shipmentId,
        eventType: e.eventType,
        previousStatus: e.fromStatus,
        newStatus: e.toStatus,
        performedBy: e.performedByUserId,
        occurredAt: e.timestamp,
    }));
}
