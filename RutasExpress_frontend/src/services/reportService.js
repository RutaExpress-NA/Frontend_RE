import { createApiClient } from "./apiClient";
import { mapKpis, mapTopServices, mockToKpiResponse, mockToTopServicesResponse } from "./analyticsMappers";
import mockReport from "../mocks/report.json";

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true";
const client = createApiClient(import.meta.env.VITE_API_BASE_URL);

export const RANGES = {
    today: "last24h",
    week: "last7d",
    month: "last30d",
};

export async function getKpis(range = RANGES.today) {
    if (USE_MOCKS) return mapKpis(mockToKpiResponse(mockReport, range));
    const { data } = await client.get("/api/report/kpis", { params: { range } });
    return mapKpis(data);
}

export async function getTopServices(range = RANGES.week, limit = 5) {
    if (USE_MOCKS) return mapTopServices(mockToTopServicesResponse(mockReport, range)).slice(0, limit);
    const { data } = await client.get("/api/report/top-services", { params: { range, limit } });
    return mapTopServices(data);
}
