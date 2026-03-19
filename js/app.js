// ──────────────────────────────────────────
//  Currency Converter – Main Application
// ──────────────────────────────────────────

import { getCurrencies, getLatestRates, convert, getYesterdayRates, getRatesForDate } from './api.js';
import { renderChart, updateChartTheme } from './chart.js';

// ── 주요 통화 목록 (비교 탭 칩 기본 선택)
const MAJOR_CURRENCIES = ['USD', 'KRW', 'JPY', 'CNY', 'IDR', 'MYR', 'EUR', 'GBP', 'CAD', 'TWD', 'CHF', 'HKD', 'SGD'];

// ── State
let currencies = {};           // { code: name }
let selectedCompare = new Set(['USD', 'EUR', 'JPY', 'GBP', 'KRW', 'CNY']);
let chartDays = 30;

// ─────────────────────────────────────────
//  Init
// ─────────────────────────────────────────
async function init() {
  loadTheme();
  setupThemeToggle();
  setupTabs();

  try {
    currencies = await getCurrencies();
  } catch {
    showToast('통화 목록 로딩 실패. 새로고침 해주세요.');
    return;
  }

  populateSelects();
  setupConverterTab();
  setupCompareTab();
  setupChartTab();
  setupFavoritesTab();

  // 초기 데이터 로드
  doConvert();
  renderComparisons();
}

// ─────────────────────────────────────────
//  Theme
// ─────────────────────────────────────────
function loadTheme() {
  const saved = localStorage.getItem('theme') || 'light';
  document.documentElement.dataset.theme = saved;
  updateThemeIcon(saved);
}

function setupThemeToggle() {
  document.getElementById('themeToggle').addEventListener('click', () => {
    const current = document.documentElement.dataset.theme;
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
    updateThemeIcon(next);
    updateChartTheme();
  });
}

function updateThemeIcon(theme) {
  document.querySelector('.theme-icon').textContent = theme === 'light' ? '🌙' : '☀️';
}

// ─────────────────────────────────────────
//  Tabs
// ─────────────────────────────────────────
function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${tab}`).classList.add('active');

      if (tab === 'chart') triggerChart();
      if (tab === 'favorites') renderFavorites();
      if (tab === 'compare') renderComparisons();
    });
  });
}

// ─────────────────────────────────────────
//  Populate <select> elements
// ─────────────────────────────────────────
const PINNED_CURRENCIES = ['USD', 'KRW', 'JPY', 'CNY', 'IDR', 'MYR'];

function buildSelectHTML(codes) {
  const pinned = PINNED_CURRENCIES.filter((c) => currencies[c]);
  const rest = codes.filter((c) => !PINNED_CURRENCIES.includes(c));
  const toOpt = (c) => `<option value="${c}">${c} – ${currencies[c]}</option>`;
  return `
    <optgroup label="⭐ 즐겨찾기">
      ${pinned.map(toOpt).join('')}
    </optgroup>
    <optgroup label="전체 통화">
      ${rest.map(toOpt).join('')}
    </optgroup>`;
}

function populateSelects() {
  const codes = Object.keys(currencies).sort();
  const pinnedHTML = buildSelectHTML(codes);
  const allHTML = codes.map((c) => `<option value="${c}">${c} – ${currencies[c]}</option>`).join('');

  // 변환 탭 셀렉트만 pinned 그룹 적용
  ['fromCurrency', 'toCurrency'].forEach((id) => {
    document.getElementById(id).innerHTML = pinnedHTML;
  });

  // 비교 탭 기준 통화는 전체 목록
  document.getElementById('compareBase').innerHTML = allHTML;

  // 차트 탭은 즐겨찾기 그룹 적용
  ['chartBase', 'chartTarget'].forEach((id) => {
    document.getElementById(id).innerHTML = pinnedHTML;
  });

  document.getElementById('fromCurrency').value = 'USD';
  document.getElementById('toCurrency').value = 'KRW';
  document.getElementById('compareBase').value = 'USD';
  document.getElementById('chartBase').value = 'USD';
  document.getElementById('chartTarget').value = 'KRW';
}

// ─────────────────────────────────────────
//  Converter Tab
// ─────────────────────────────────────────
function setupConverterTab() {
  const fromAmount = document.getElementById('fromAmount');
  const toCurrency = document.getElementById('toCurrency');
  const fromCurrency = document.getElementById('fromCurrency');

  fromAmount.addEventListener('input', doConvert);
  fromCurrency.addEventListener('change', doConvert);
  toCurrency.addEventListener('change', doConvert);

  document.getElementById('swapBtn').addEventListener('click', () => {
    const tmp = fromCurrency.value;
    fromCurrency.value = toCurrency.value;
    toCurrency.value = tmp;
    doConvert();
  });

  document.getElementById('addFavoriteBtn').addEventListener('click', addToFavorites);

  document.getElementById('showChartBtn').addEventListener('click', () => {
    document.querySelector('[data-tab="chart"]').click();
    document.getElementById('chartBase').value = document.getElementById('fromCurrency').value;
    document.getElementById('chartTarget').value = document.getElementById('toCurrency').value;
    triggerChart();
  });
}

async function doConvert() {
  const from = document.getElementById('fromCurrency').value;
  const to = document.getElementById('toCurrency').value;
  const amount = parseFloat(document.getElementById('fromAmount').value);

  if (!from || !to || isNaN(amount) || amount < 0) return;

  try {
    const result = await convert(amount, from, to);
    document.getElementById('toAmount').value = result !== undefined ? result.toFixed(4) : '';

    const rate = await convert(1, from, to);
    document.getElementById('rateDisplay').textContent =
      `1 ${from} = ${rate.toFixed(4)} ${to}`;

    document.getElementById('lastUpdated').textContent =
      `마지막 업데이트: ${new Date().toLocaleTimeString('ko-KR')}`;
  } catch (err) {
    showToast('환율 조회 실패: ' + err.message);
  }
}

// ─────────────────────────────────────────
//  Compare Tab
// ─────────────────────────────────────────
function setupCompareTab() {
  document.getElementById('compareAmount').addEventListener('input', renderComparisons);
  document.getElementById('compareBase').addEventListener('change', renderComparisons);

  // 날짜 기본값: 오늘
  const dateInput = document.getElementById('compareDate');
  const today = new Date().toISOString().split('T')[0];
  dateInput.value = today;
  dateInput.max = today;
  dateInput.addEventListener('change', renderComparisons);

  document.getElementById('compareDateToday').addEventListener('click', () => {
    const t = new Date().toISOString().split('T')[0];
    dateInput.value = t;
    renderComparisons();
  });

  buildCurrencyChips();
}

function buildCurrencyChips() {
  const container = document.getElementById('currencyChips');
  container.innerHTML = MAJOR_CURRENCIES.map((code) => {
    const active = selectedCompare.has(code) ? 'active' : '';
    return `<button class="chip ${active}" data-code="${code}">${code}</button>`;
  }).join('');

  container.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const code = chip.dataset.code;
      if (selectedCompare.has(code)) {
        selectedCompare.delete(code);
        chip.classList.remove('active');
      } else {
        selectedCompare.add(code);
        chip.classList.add('active');
      }
      renderComparisons();
    });
  });
}

async function renderComparisons() {
  const base = document.getElementById('compareBase').value;
  const amount = parseFloat(document.getElementById('compareAmount').value) || 1;
  const selectedDate = document.getElementById('compareDate').value;
  const targets = [...selectedCompare].filter((c) => c !== base);
  const tbody = document.getElementById('compareTableBody');

  if (!targets.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="loading-row">비교할 통화를 선택하세요.</td></tr>';
    return;
  }

  tbody.innerHTML = '<tr><td colspan="4" class="loading-row">로딩 중...</td></tr>';

  // 전일 날짜 계산
  const prevDate = new Date(selectedDate);
  prevDate.setDate(prevDate.getDate() - 1);
  const prevDateStr = prevDate.toISOString().split('T')[0];

  try {
    const [selected, previous] = await Promise.all([
      getRatesForDate(base, targets, selectedDate),
      getRatesForDate(base, targets, prevDateStr),
    ]);

    tbody.innerHTML = targets.map((code) => {
      const rate = selected.rates[code];
      const converted = (amount * rate).toFixed(4);
      const name = currencies[code] || code;

      let changeHtml = '<span class="change-neutral">–</span>';
      if (previous && previous.rates && previous.rates[code]) {
        const prev = previous.rates[code];
        const pct = ((rate - prev) / prev) * 100;
        const sign = pct >= 0 ? '+' : '';
        const cls = pct > 0 ? 'change-positive' : pct < 0 ? 'change-negative' : 'change-neutral';
        changeHtml = `<span class="${cls}">${sign}${pct.toFixed(2)}%</span>`;
      }

      return `
        <tr>
          <td>
            <div class="currency-flag-name">
              <span class="currency-code">${code}</span>
              <span class="currency-name">${name}</span>
            </div>
          </td>
          <td>${rate.toFixed(4)}</td>
          <td class="amount-cell">${converted}</td>
          <td>${changeHtml}</td>
        </tr>`;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" class="loading-row">오류: ${err.message}</td></tr>`;
  }
}

// ─────────────────────────────────────────
//  Chart Tab
// ─────────────────────────────────────────
function setupChartTab() {
  document.getElementById('chartBase').addEventListener('change', triggerChart);
  document.getElementById('chartTarget').addEventListener('change', triggerChart);

  document.querySelectorAll('.period-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.period-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      chartDays = parseInt(btn.dataset.days, 10);
      triggerChart();
    });
  });
}

function triggerChart() {
  const from = document.getElementById('chartBase').value;
  const to = document.getElementById('chartTarget').value;
  if (from && to && from !== to) {
    renderChart(from, to, chartDays);
  }
}

// ─────────────────────────────────────────
//  Favorites
// ─────────────────────────────────────────
function loadFavorites() {
  try {
    return JSON.parse(localStorage.getItem('favorites') || '[]');
  } catch {
    return [];
  }
}

function saveFavorites(list) {
  localStorage.setItem('favorites', JSON.stringify(list));
}

function addToFavorites() {
  const from = document.getElementById('fromCurrency').value;
  const to = document.getElementById('toCurrency').value;
  const list = loadFavorites();

  if (list.some((f) => f.from === from && f.to === to)) {
    showToast('이미 즐겨찾기에 있습니다.');
    return;
  }

  list.push({ from, to, addedAt: Date.now() });
  saveFavorites(list);
  showToast(`⭐ ${from} → ${to} 즐겨찾기 추가!`);
}

function setupFavoritesTab() {
  // 탭 클릭 시 renderFavorites 호출 (setupTabs에서 이미 처리)
}

async function renderFavorites() {
  const list = loadFavorites();
  const container = document.getElementById('favoritesList');

  if (!list.length) {
    container.innerHTML = '<div class="empty-state">저장된 즐겨찾기가 없습니다.</div>';
    return;
  }

  // 각 쌍의 현재 환율 조회
  const ratePromises = list.map(async ({ from, to }) => {
    try {
      const rate = await convert(1, from, to);
      return rate;
    } catch {
      return null;
    }
  });

  const rates = await Promise.all(ratePromises);

  container.innerHTML = list.map(({ from, to }, i) => {
    const rate = rates[i];
    const rateStr = rate !== null ? `1 ${from} = ${rate.toFixed(4)} ${to}` : '환율 조회 실패';
    return `
      <div class="favorite-item" data-index="${i}">
        <div>
          <div class="fav-pair">${from} → ${to}</div>
          <div class="fav-rate">${rateStr}</div>
        </div>
        <div class="fav-actions">
          <button class="fav-btn fav-btn-use" data-action="use" data-from="${from}" data-to="${to}">변환에 사용</button>
          <button class="fav-btn fav-btn-delete" data-action="delete" data-index="${i}">삭제</button>
        </div>
      </div>`;
  }).join('');

  container.querySelectorAll('[data-action="use"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('fromCurrency').value = btn.dataset.from;
      document.getElementById('toCurrency').value = btn.dataset.to;
      doConvert();
      document.querySelector('[data-tab="converter"]').click();
    });
  });

  container.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.index, 10);
      const list = loadFavorites();
      list.splice(idx, 1);
      saveFavorites(list);
      renderFavorites();
      showToast('즐겨찾기에서 삭제했습니다.');
    });
  });
}

// ─────────────────────────────────────────
//  Toast
// ─────────────────────────────────────────
let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}

// ─────────────────────────────────────────
//  Start
// ─────────────────────────────────────────
init();
