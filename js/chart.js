// ──────────────────────────────────────────
//  Chart.js wrapper for exchange rate history
// ──────────────────────────────────────────

import { getHistory } from './api.js';

let chartInstance = null;

/**
 * 히스토리 차트 렌더링
 * @param {string} from
 * @param {string} to
 * @param {number} days
 */
export async function renderChart(from, to, days) {
  const loadingEl = document.getElementById('chartLoading');
  const statsEl = document.getElementById('chartStats');
  const canvas = document.getElementById('rateChart');

  loadingEl.classList.remove('hidden');
  statsEl.innerHTML = '';

  try {
    const { dates, rates } = await getHistory(from, to, days);

    loadingEl.classList.add('hidden');

    const isDark = document.documentElement.dataset.theme === 'dark';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    const textColor = isDark ? '#94a3b8' : '#718096';
    const lineColor = '#3b82f6';
    const fillColor = isDark ? 'rgba(59,130,246,0.12)' : 'rgba(59,130,246,0.08)';

    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }

    chartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels: dates.map(formatDate),
        datasets: [{
          label: `${from} → ${to}`,
          data: rates,
          borderColor: lineColor,
          backgroundColor: fillColor,
          borderWidth: 2,
          pointRadius: rates.length <= 30 ? 3 : 0,
          pointHoverRadius: 5,
          pointBackgroundColor: lineColor,
          fill: true,
          tension: 0.3,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.parsed.y.toFixed(4)}`,
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: textColor,
              maxTicksLimit: 8,
              maxRotation: 0,
            },
            grid: { color: gridColor },
          },
          y: {
            ticks: {
              color: textColor,
              callback: (v) => v.toFixed(4),
            },
            grid: { color: gridColor },
          },
        },
      },
    });

    renderStats(from, to, rates, statsEl);
  } catch (err) {
    loadingEl.classList.remove('hidden');
    loadingEl.textContent = `차트 로딩 실패: ${err.message}`;
  }
}

/** 차트 통계 (최고/최저/평균/변동률) */
function renderStats(from, to, rates, container) {
  if (!rates.length) return;
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  const avg = rates.reduce((a, b) => a + b, 0) / rates.length;
  const change = ((rates[rates.length - 1] - rates[0]) / rates[0]) * 100;
  const changeSign = change >= 0 ? '+' : '';
  const changeClass = change > 0 ? 'change-positive' : change < 0 ? 'change-negative' : 'change-neutral';

  container.innerHTML = `
    <div class="stat-box">
      <div class="stat-label">최고</div>
      <div class="stat-value">${max.toFixed(4)}</div>
    </div>
    <div class="stat-box">
      <div class="stat-label">최저</div>
      <div class="stat-value">${min.toFixed(4)}</div>
    </div>
    <div class="stat-box">
      <div class="stat-label">평균</div>
      <div class="stat-value">${avg.toFixed(4)}</div>
    </div>
    <div class="stat-box">
      <div class="stat-label">기간 변동</div>
      <div class="stat-value ${changeClass}">${changeSign}${change.toFixed(2)}%</div>
    </div>
  `;
}

/** YYYY-MM-DD → MM/DD */
function formatDate(dateStr) {
  const [, m, d] = dateStr.split('-');
  return `${m}/${d}`;
}

/** 테마 변경 시 차트 색상 업데이트 */
export function updateChartTheme() {
  if (!chartInstance) return;
  const isDark = document.documentElement.dataset.theme === 'dark';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const textColor = isDark ? '#94a3b8' : '#718096';
  chartInstance.options.scales.x.ticks.color = textColor;
  chartInstance.options.scales.x.grid.color = gridColor;
  chartInstance.options.scales.y.ticks.color = textColor;
  chartInstance.options.scales.y.grid.color = gridColor;
  chartInstance.update();
}
