import { createApiClient } from "./apiClient";
import { mapAuditTimeline, mockToAuditResponse } from "./analyticsMappers";
import mockAudit from "../mocks/audit.json";
import mockShipments from "../mocks/shipments.json";

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true";
const client = createApiClient(import.meta.env.VITE_API_BASE_URL);

export async function getAuditTimeline({ limit = 200, ...filters } = {}) {
    if (USE_MOCKS) {
        const all = mapAuditTimeline(mockToAuditResponse(mockAudit, mockShipments));
        return all.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, limit);
    }
    const { data } = await client.get("/api/audit/timeline", { params: { limit, ...filters } });
    return mapAuditTimeline(data).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

export async function getAuditByTracking(trackingCode) {
    if (USE_MOCKS) {
        return (await getAuditTimeline({ limit: 1000 }))
            .filter((e) => e.trackingCode === trackingCode)
            .reverse();
    }
    const { data } = await client.get(`/api/audit/timeline/${encodeURIComponent(trackingCode)}`);
    return mapAuditTimeline(data).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

export async function getAuditSummary() {
    if (USE_MOCKS) {
        const list = await getAuditTimeline({ limit: 1000 });
        const byStatus = {};
        list.forEach((e) => (byStatus[e.toStatus] = (byStatus[e.toStatus] ?? 0) + 1));
        return { total: list.length, byUser: {}, byStatus };
    }
    const { data } = await client.get("/api/audit/summary");
    return data;
}
