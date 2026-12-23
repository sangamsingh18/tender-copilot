import BarChart from './BarChart.jsx';
import { CHART_COLORS } from './chartColors.js';

/**
 * rows: [{ month, label, count, approved }]
 * Grouped bars: created (ice blue) and approved (green).
 */
export default function MonthColumns({ rows = [], height = 160 }) {
  if (!rows.length) {
    return <p className="py-8 text-center text-caption text-fg-muted">No throughput data yet</p>;
  }
  return (
    <BarChart
      title="Bids created and approved per month"
      labels={rows.map((row) => row.label)}
      height={height}
      stacked={false}
      series={[
        {
          key: 'created',
          label: 'Created',
          color: CHART_COLORS.primary,
          values: rows.map((row) => Number(row.count) || 0),
        },
        {
          key: 'approved',
          label: 'Approved',
          color: CHART_COLORS.positive,
          values: rows.map((row) => Number(row.approved) || 0),
        },
      ]}
    />
  );
}
