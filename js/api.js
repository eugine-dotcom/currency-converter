// ──────────────────────────────────────────
//  Frankfurter API wrapper
//  https://www.frankfurter.app/docs/
// ──────────────────────────────────────────

const BASE_URL = 'https://api.frankfurter.app';

/** 캐시: { key: { data, timestamp } } */
const _cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5분

async function fetchJSON(url) {
  const cached = _cache.get(url);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API Error ${res.status}: ${res.statusText}`);
  const data = await res.json();
  _cache.set(url, { data, timestamp: Date.now() });
  return data;
}

/**
 * 지원 통화 목록 조회
 * @returns {Promise<Record<string, string>>} { USD: 'US Dollar', ... }
 */
export async function getCurrencies() {
  return fetchJSON(`${BASE_URL}/currencies`);
}

/**
 * 최신 환율 조회
 * @param {string} base - 기준 통화 (예: 'USD')
 * @param {string[]} [targets] - 대상 통화 배열 (생략 시 전체)
 * @returns {Promise<{ base, date, rates: Record<string, number> }>}
 */
export async function getLatestRates(base, targets = []) {
  let url = `${BASE_URL}/latest?base=${base}`;
  if (targets.length > 0) url += `&to=${targets.join(',')}`;
  return fetchJSON(url);
}

/**
 * 특정 두 통화 간 환율 변환
 * @param {number} amount
 * @param {string} from
 * @param {string} to
 * @returns {Promise<number>}
 */
export async function convert(amount, from, to) {
  if (from === to) return amount;
  const url = `${BASE_URL}/latest?amount=${amount}&from=${from}&to=${to}`;
  const data = await fetchJSON(url);
  return data.rates[to];
}

/**
 * 히스토리 환율 조회
 * @param {string} from - 기준 통화
 * @param {string} to - 대상 통화
 * @param {number} days - 조회 일수 (7 | 30 | 90)
 * @returns {Promise<{ dates: string[], rates: number[] }>}
 */
export async function getHistory(from, to, days) {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - days);

  const fmt = (d) => d.toISOString().split('T')[0];
  const url = `${BASE_URL}/${fmt(start)}..${fmt(end)}?base=${from}&to=${to}`;

  const data = await fetchJSON(url);
  const dates = Object.keys(data.rates).sort();
  const rates = dates.map((d) => data.rates[d][to]);
  return { dates, rates };
}

/**
 * 특정 날짜 환율 조회
 * @param {string} base - 기준 통화
 * @param {string[]} targets - 대상 통화 배열
 * @param {string} date - 'YYYY-MM-DD' 형식
 * @returns {Promise<{ base, date, rates: Record<string, number> }>}
 */
export async function getRatesForDate(base, targets = [], date) {
  const today = new Date().toISOString().split('T')[0];
  const endpoint = date === today ? 'latest' : date;
  let url = `${BASE_URL}/${endpoint}?base=${base}`;
  if (targets.length > 0) url += `&to=${targets.join(',')}`;
  return fetchJSON(url);
}

/**
 * 어제 환율 조회 (변동률 계산용)
 * @param {string} base
 * @param {string[]} targets
 */
export async function getYesterdayRates(base, targets = []) {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const dateStr = yesterday.toISOString().split('T')[0];

  let url = `${BASE_URL}/${dateStr}?base=${base}`;
  if (targets.length > 0) url += `&to=${targets.join(',')}`;
  try {
    return fetchJSON(url);
  } catch {
    return null;
  }
}
