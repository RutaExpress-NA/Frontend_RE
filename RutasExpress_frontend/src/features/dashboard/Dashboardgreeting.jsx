/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from "react";

const PERIODS = [
  { key: "today", label: "Hoy" },
  { key: "week", label: "Semana" },
  { key: "month", label: "Mes" },
];

export function DashboardGreeting({ userName, showPeriodTabs = false, period = "today", onPeriodChange }) {
  const [greeting, setGreeting] = useState("");
  const [isTyping, setIsTyping] = useState(true);
  const fullGreeting = `¡Buenos días, ${userName}!`;

  // Efecto de escritura
  useEffect(() => {
    if (isTyping && greeting.length < fullGreeting.length) {
      const timer = setTimeout(() => {
        setGreeting(fullGreeting.slice(0, greeting.length + 1));
      }, 50);
      return () => clearTimeout(timer);
    } else if (greeting.length === fullGreeting.length) {
      setIsTyping(false);
    }
  }, [greeting, isTyping, fullGreeting]);

  // cambian según la hora (agregar más y aleatorias si se quiere)
  const getMotivationalPhrase = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Todo bajo control";
    if (hour < 18) return "Mantén el ritmo";
    return "Casi listos para cerrar";
  };

  const today = new Date().toLocaleDateString("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const capitalizedToday = today.charAt(0).toUpperCase() + today.slice(1);

  return (
    <header className="rex-dashboard__header rex-page-header">
      <div className="rex-dashboard__greeting-section">
        <h1 className="rex-dashboard__title">
          {greeting}
          {isTyping && <span className="rex-dashboard__cursor">|</span>}
        </h1>
        <p className="rex-dashboard__subtitle">
          <span className="rex-dashboard__date">{capitalizedToday}</span>
            <span className="rex-dashboard__separator">·</span>
          <span className="rex-dashboard__phrase">{getMotivationalPhrase()}</span>
        </p>
      </div>
      {showPeriodTabs && (
        <div className="rex-dashboard__period-tabs" role="tablist">
          {PERIODS.map((p) => (
            <button key={p.key} type="button" role="tab" aria-selected={period === p.key}
              onClick={() => onPeriodChange?.(p.key)}
              className={`rex-dashboard__period-tab ${period === p.key ? "rex-dashboard__period-tab--active" : ""}`}>
              {p.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}