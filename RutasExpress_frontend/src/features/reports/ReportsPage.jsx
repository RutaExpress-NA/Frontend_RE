import { useState } from "react";
import { Card } from "../../ui/Card";
import { StatCard } from "../../ui/StatCard";
import { BarChart } from "../../ui/BarChart";
import { ProgressBar } from "../../ui/ProgressBar";
import { StatusBadge } from "../../ui/StatusBadge";
import { AsyncNotice } from "../../ui/AsyncNotice";
import { ClockIcon, CheckIcon, TruckIcon, AlertIcon } from "../../ui/Icons";
import { STATUS_LABEL, STATUS_TONE } from "../shipments/shipmentStatus";
import { formatMinutes } from "../../utils/formatMinutes";
import { ALL_STATUSES } from "../../services/analyticsMappers";
import { useAsyncData } from "../../hooks/useAsyncData";
import { getKpis, getTopServices, RANGES } from "../../services/reportService";

const PERIODS = [
    { key: "today", label: "Hoy", text: "Últimas 24 horas" },
    { key: "week", label: "Semana", text: "Últimos 7 días" },
    { key: "month", label: "Mes", text: "Últimos 30 días" },
];

export function ReportsPage() {
    const [period, setPeriod] = useState("today");
    const range = RANGES[period];
    const periodText = PERIODS.find((p) => p.key === period).text;

    const kpis = useAsyncData(() => getKpis(range), [range]);
    const top = useAsyncData(() => getTopServices(range, 5), [range]);

    const k = kpis.data;
    const services = top.data ?? [];
    const maxServiceCount = Math.max(...services.map((s) => s.count), 1);
    const totalShipments = k ? Object.values(k.byStatus).reduce((a, b) => a + b, 0) : 0;

    const stats = k
        ? [
            {
                icon: <ClockIcon size={20} />,
                value: k.avgLeadTimeMinutes == null ? "—" : formatMinutes(k.avgLeadTimeMinutes),
                label: "Tiempo promedio",
                sublabel: k.avgLeadTimeMinutes == null ? "Aún sin entregas" : "Lead time de entrega",
                tone: "primary",
            },
                { icon: <CheckIcon size={20} />, value: k.delivered, label: "Entregados", sublabel: periodText, tone: "success" },
                { icon: <TruckIcon size={20} />, value: k.byStatus.EN_RUTA, label: "En ruta", sublabel: "Actualmente", tone: "warning" },
                { icon: <AlertIcon size={20} />, value: k.cancelled, label: "Cancelados", sublabel: periodText, tone: "danger" },]
        : [];

    return (
        <div className="rex-reports-page">
            <header className="rex-reports-page__header rex-page-header">
                <div>
                    <h1 className="rex-reports-page__title">Reportería</h1>
                    <p className="rex-reports-page__subtitle">Panel de KPIs de la red · {periodText}</p>
                </div>
                <div className="rex-dashboard__period-tabs" role="tablist">
                    {PERIODS.map((p) => (
                        <button
                            key={p.key}
                            type="button"
                            role="tab"
                            aria-selected={period === p.key}
                            onClick={() => setPeriod(p.key)}
                            className={`rex-dashboard__period-tab ${period === p.key ? "rex-dashboard__period-tab--active" : ""}`}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
            </header>

            <AsyncNotice loading={kpis.loading && !k} error={kpis.error} onRetry={kpis.reload}>
                <div className="rex-dashboard__stats">
                    {stats.map((s) => (
                        <StatCard key={s.label} {...s} />
                    ))}
                </div>

                <Card padding="lg">
                    <h2 className="rex-panel__title">{period === "today" ? "Envíos por hora" : "Envíos por día"}</h2>
                    {k && <BarChart data={k.series} />}
                </Card>

                <div className="rex-shipment-detail__grid">
                    <Card padding="lg">
                        <h2 className="rex-panel__title">Estado de los envíos del periodo</h2>
                        <div className="rex-status-breakdown">
                            {k &&
                                ALL_STATUSES.map((status) => {
                                    const value = k.byStatus[status];
                                    const pct = totalShipments > 0 ? (value / totalShipments) * 100 : 0;
                                    const tone = STATUS_TONE[status];
                                    return (
                                        <div key={status} className="rex-status-breakdown__row">
                                            <StatusBadge label={STATUS_LABEL[status]} tone={tone} />
                                            <div className="rex-status-breakdown__track">
                                                <div
                                                    className="rex-status-breakdown__fill"
                                                    style={{ width: `${pct}%`, background: `var(--tone-${tone}-text)` }}
                                                />
                                            </div>
                                            <span className="rex-status-breakdown__count">{value}</span>
                                        </div>
                                    );
                                })}
                        </div>
                    </Card>

                    <Card padding="lg">
                        <h2 className="rex-panel__title">Servicios más usados</h2>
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
                </div>
            </AsyncNotice>
        </div>
    );
}
