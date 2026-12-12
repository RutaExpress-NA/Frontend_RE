import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { StatCard } from "../../ui/StatCard";
import { ProgressBar } from "../../ui/ProgressBar";
import { AsyncNotice } from "../../ui/AsyncNotice";
import { ShipmentRow } from "../shipments/ShipmentRow";
import { ActivityRow } from "../audit/ActivityRow";
import { CoverageMap } from "../../ui/CoverageMap";
import { getVisibleShipments } from "../shipments/shipmentsScope";
import { PackageIcon, CheckIcon, ClockIcon, AlertIcon, MapPinIcon, BellIcon, RefreshIcon } from "../../ui/Icons";

import { useAsyncData } from "../../hooks/useAsyncData";
import { getKpis, getTopServices, RANGES } from "../../services/reportService";
import { getAuditTimeline } from "../../services/auditService";
import { getShipments } from "../../services/shipmentsService";

const PERIOD_LABEL = {
    today: "Últimas 24 horas",
    week: "Últimos 7 días",
    month: "Últimos 30 días",
};

export function AdminDashboardView({ period = "today" }) {
    const navigate = useNavigate();
    const { user, hasRole } = useAuth();
    const range = RANGES[period] ?? RANGES.today;

    // Cada panel carga por separado: si uno falla, los demás siguen funcionando.
    const kpis = useAsyncData(() => getKpis(range), [range]);
    const top = useAsyncData(() => getTopServices(range, 5), [range]);
    const activity = useAsyncData(() => getAuditTimeline({ limit: 5 }), []);
    const shipments = useAsyncData(() => getShipments(), []);

    function reloadAll() {
        kpis.reload();
        top.reload();
        activity.reload();
        shipments.reload();
    }

    const k = kpis.data;
    const sublabelPeriod = PERIOD_LABEL[period];

    const stats = k
        ? [
            { icon: <PackageIcon size={20} />, value: k.inProcess, label: "En Proceso", sublabel: "Creado a en ruta", tone: "primary" },
            { icon: <CheckIcon size={20} />, value: k.delivered, label: "Entregados", sublabel: sublabelPeriod, tone: "success" },
            { icon: <ClockIcon size={20} />, value: k.byStatus.EN_RUTA, label: "En Tránsito", sublabel: "Actualmente en ruta", tone: "warning" },
            { icon: <AlertIcon size={20} />, value: k.cancelled, label: "Cancelados", sublabel: sublabelPeriod, tone: "danger" },]
        : [];

    const recentShipments = [...getVisibleShipments(shipments.data ?? [], user, hasRole)]
        .sort((a, b) => new Date(b.updatedAt ?? b.createdAt) - new Date(a.updatedAt ?? a.createdAt))
        .slice(0, 5);

    const services = top.data ?? [];
    const maxServiceCount = Math.max(...services.map((s) => s.count), 1);

    return (
        <>
            <AsyncNotice loading={kpis.loading && !k} error={kpis.error} onRetry={kpis.reload}>
                <div className="rex-dashboard__stats">
                    {stats.map((s) => (
                        <StatCard key={s.label} {...s} />
                    ))}
                </div>
            </AsyncNotice>

            <div className="rex-dashboard__grid">
                <Card padding="lg" className="rex-dashboard__panel">
                    <div className="rex-panel__header">
                        <h2 className="rex-panel__title">Envíos Recientes</h2>
                    </div>
                    <AsyncNotice loading={shipments.loading && !shipments.data} error={shipments.error} onRetry={shipments.reload}>
                        <div className="rex-shipment-list">
                            {recentShipments.length === 0 && (
                                <p className="rex-shipments-page__empty">Todavía no hay envíos.</p>
                            )}
                            {recentShipments.map((s) => (
                                <ShipmentRow key={s.id} shipment={s} onClick={() => navigate(`/shipments/${s.id}`)} />
                            ))}
                        </div>
                    </AsyncNotice>
                </Card>

                <div className="rex-dashboard__side">
                    <Card padding="lg">
                        <div className="rex-panel__header">
                            <h2 className="rex-panel__title">
                                <MapPinIcon size={16} className="rex-panel__title-icon" />
                                Cobertura
                            </h2>
                        </div>
                        <CoverageMap />
                    </Card>

                    <Card padding="lg">
                        <div className="rex-panel__header">
                            <h2 className="rex-panel__title">
                                <BellIcon size={16} className="rex-panel__title-icon" />
                                Actividad
                            </h2>
                        </div>
                        <AsyncNotice loading={activity.loading && !activity.data} error={activity.error} onRetry={activity.reload}>
                            <div className="rex-activity-list">
                                {(activity.data ?? []).length === 0 && (
                                    <p className="rex-shipments-page__empty">Sin actividad reciente.</p>
                                )}
                                {(activity.data ?? []).map((a) => (
                                    <ActivityRow key={a.id} event={a} />
                                ))}
                            </div>
                        </AsyncNotice>
                    </Card>
                </div>
            </div>

            <Card padding="lg" className="rex-dashboard__panel">
                <div className="rex-panel__header">
                    <h2 className="rex-panel__title">Servicios más usados</h2>
                    <Button variant="outline" size="sm" icon={<RefreshIcon size={14} />} onClick={reloadAll}>
                        Actualizar
                    </Button>
                </div>
                <AsyncNotice loading={top.loading && !top.data} error={top.error} onRetry={top.reload}>
                    <div className="rex-service-performance">
                        {services.length === 0 && (
                            <p className="rex-shipments-page__empty">Sin envíos en este periodo.</p>
                        )}
                        {services.map((s) => (
                            <ProgressBar
                                key={s.name}
                                label={s.name}
                                value={s.count}
                                max={maxServiceCount}
                                countLabel={`${s.count} env.`}
                            />
                        ))}
                    </div>
                </AsyncNotice>
            </Card>
        </>
    );
}
