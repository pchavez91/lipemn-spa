"use client";

import { useMemo, useState } from "react";

export type MonthlyFinance = {
  key: string;
  label: string;
  ingresos: number;
  gastos: number | null;
};

type Props = {
  months: MonthlyFinance[];
  currentMonth: string;
  gastosAvailable: boolean;
};

const currency = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

export function DashboardChart({
  months,
  currentMonth,
  gastosAvailable,
}: Props) {
  const [goalInput, setGoalInput] = useState("15000000");
  const [selectedKey, setSelectedKey] = useState(currentMonth);
  const parsedGoal = Number(goalInput);
  const goal =
    Number.isFinite(parsedGoal) && parsedGoal > 0 ? parsedGoal : 15_000_000;
  const selectedMonth = months.find((month) => month.key === selectedKey);
  const geometry = useMemo(() => {
    const width = 840;
    const height = 330;
    const left = 72;
    const right = 18;
    const top = 26;
    const bottom = 44;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const max = Math.max(
      goal,
      ...months.flatMap((month) => [
        month.ingresos,
        ...(month.gastos === null ? [] : [month.gastos]),
      ]),
      1,
    );
    const scaleMax = max * 1.14;
    return {
      width,
      height,
      left,
      top,
      plotWidth,
      plotHeight,
      scaleMax,
      y: (value: number) => top + plotHeight * (1 - value / scaleMax),
      step: plotWidth / months.length,
    };
  }, [goal, months]);

  return (
    <section className="panel" aria-labelledby="finance-heading">
      <header className="panel-heading">
        <div>
          <h2 id="finance-heading">Resumen financiero</h2>
          <p>Ingresos y gastos mensuales frente a la meta de ventas.</p>
        </div>
      </header>
      <div className="panel-body">
        <div className="chart-controls">
          <div className="chart-control">
            <label htmlFor="chart-month">Mes destacado</label>
            <select
              className="month-select"
              id="chart-month"
              value={selectedKey}
              onChange={(event) => setSelectedKey(event.target.value)}
            >
              {months.map((month) => (
                <option key={month.key} value={month.key}>
                  {month.label}
                </option>
              ))}
            </select>
          </div>
          <div className="chart-control">
            <label htmlFor="monthly-goal">Meta mensual (CLP)</label>
            <input
              className="goal-input"
              id="monthly-goal"
              type="number"
              min="1"
              step="100000"
              value={goalInput}
              onChange={(event) => setGoalInput(event.target.value)}
              aria-invalid={goalInput !== "" && goal !== parsedGoal}
            />
          </div>
        </div>
        <p className="chart-summary" aria-live="polite">
          <span>
            Ingresos:{" "}
            <strong>
              {currency.format(selectedMonth?.ingresos ?? 0)}
            </strong>
          </span>
          <span>
            Gastos:{" "}
            <strong>
              {selectedMonth?.gastos === null ||
              selectedMonth?.gastos === undefined
                ? "No disponible"
                : currency.format(selectedMonth.gastos)}
            </strong>
          </span>
        </p>
        <div className="chart-scroll">
          <svg
            className="finance-chart"
            viewBox={`0 0 ${geometry.width} ${geometry.height}`}
            role="img"
            aria-label="Gráfico mensual de ingresos, gastos y meta configurable"
          >
            {[0, 1, 2, 3].map((step) => {
              const value = (geometry.scaleMax * step) / 3;
              const y = geometry.y(value);
              return (
                <g key={step}>
                  <line
                    className="chart-grid-line"
                    x1={geometry.left}
                    x2={geometry.width - 18}
                    y1={y}
                    y2={y}
                  />
                  <text
                    className="chart-axis-label"
                    x={geometry.left - 10}
                    y={y + 4}
                    textAnchor="end"
                  >
                    {new Intl.NumberFormat("es-CL", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(value)}
                  </text>
                </g>
              );
            })}
            <line
              className="chart-goal-line"
              x1={geometry.left}
              x2={geometry.width - 18}
              y1={geometry.y(goal)}
              y2={geometry.y(goal)}
            />
            <text
              className="chart-goal-label"
              x={geometry.width - 18}
              y={geometry.y(goal) - 7}
              textAnchor="end"
            >
              Meta {currency.format(goal)}
            </text>
            {months.map((month, index) => {
              const center = geometry.left + geometry.step * (index + 0.5);
              const incomeY = geometry.y(month.ingresos);
              const selected = month.key === selectedKey;
              const expenseY =
                month.gastos === null ? geometry.y(0) : geometry.y(month.gastos);
              const barWidth = Math.min(16, geometry.step * 0.28);
              return (
                <g key={month.key}>
                  <rect
                    className="chart-income-bar"
                    x={center - barWidth - 2}
                    y={incomeY}
                    width={barWidth}
                    height={geometry.y(0) - incomeY}
                    opacity={selected ? 1 : 0.68}
                  >
                    <title>
                      {month.label}: ingresos {currency.format(month.ingresos)}
                    </title>
                  </rect>
                  {month.gastos !== null ? (
                    <rect
                      className="chart-expense-bar"
                      x={center + 2}
                      y={expenseY}
                      width={barWidth}
                      height={geometry.y(0) - expenseY}
                      opacity={selected ? 1 : 0.68}
                    >
                      <title>
                        {month.label}: gastos {currency.format(month.gastos)}
                      </title>
                    </rect>
                  ) : null}
                  <text
                    className={`chart-month-label${selected ? " chart-month-label--selected" : ""}`}
                    x={center}
                    y={geometry.height - 16}
                    textAnchor="middle"
                  >
                    {month.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="chart-legend" aria-label="Leyenda del gráfico">
          <span className="legend-item">
            <span className="legend-swatch" aria-hidden="true" />
            Ingresos
          </span>
          {gastosAvailable ? (
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--expense" aria-hidden="true" />
              Gastos
            </span>
          ) : null}
          <span className="legend-item">
            <span className="legend-swatch legend-swatch--goal" aria-hidden="true" />
            Meta mensual
          </span>
        </div>
      </div>
    </section>
  );
}
