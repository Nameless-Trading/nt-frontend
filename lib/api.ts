export interface PortfolioSnapshot {
    timestamp: string;
    value: number;
    return_: number;
    cumulative_return: number;
    return_dollar: number;
    cumulative_return_dollar: number;
    benchmark_cumulative_return: number | null;
}

export interface PortfolioSummary {
    total_return: number | null;
    total_return_dollar: number | null;
    mean_return_ann: number | null;
    volatility_ann: number | null;
    sharpe: number | null;
    benchmark_total_return: number | null;
    benchmark_mean_return_ann: number | null;
    benchmark_volatility_ann: number | null;
    benchmark_sharpe: number | null;
}

export interface SignalMetrics {
    value: number | null;
    score: number | null;
    alpha: number | null;
}

export interface SecurityRow {
    ticker: string;
    price: number | null;
    return_1d: number | null;
    return_5d: number | null;
    return_1m: number | null;
    idio_vol: number | null;
    historical_beta: number | null;
    predicted_beta: number | null;
    weight: number | null;
    benchmark_weight: number | null;
    signals: Record<string, SignalMetrics>;
}

export interface SecuritiesResponse {
    date: string;
    signals: string[];
    rows: SecurityRow[];
}

// Same-origin path: the browser fetches /api/* from this app, and Next.js
// proxies it to the backend server-side (see next.config.ts rewrites). Keeping
// requests same-origin avoids cross-site fetch failures in iOS Safari.
const API_BASE_URL = '/api';

export async function getPortfolioHistory(period: string): Promise<PortfolioSnapshot[]> {
    const url = `${API_BASE_URL}/portfolio_history/${period}`;
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Failed to fetch portfolio history: ${response.statusText}`);
    }

    const data: PortfolioSnapshot[] = await response.json();
    return data;
}

export async function getPortfolioSummary(period: string): Promise<PortfolioSummary> {
    const url = `${API_BASE_URL}/portfolio_summary/${period}`;
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Failed to fetch portfolio summary: ${response.statusText}`);
    }

    const data: PortfolioSummary = await response.json();
    return data;
}

export async function getSecuritiesDates(): Promise<string[]> {
    const url = `${API_BASE_URL}/securities/dates`;
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Failed to fetch securities dates: ${response.statusText}`);
    }

    const data: string[] = await response.json();
    return data;
}

export async function getSecurities(date?: string): Promise<SecuritiesResponse> {
    const url = date
        ? `${API_BASE_URL}/securities?date=${date}`
        : `${API_BASE_URL}/securities`;
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Failed to fetch securities: ${response.statusText}`);
    }

    const data: SecuritiesResponse = await response.json();
    return data;
}
