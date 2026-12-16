export type Price = [number, number, number, number];
export type PriceRule = { re: RegExp; price: Price; then?: [string, Price] };
export type CostRow = { date: string; tool: string; model: string; input_tokens: number; output_tokens: number; cache_tokens: number };
export type CostLine = { tool: string; model: string; tokens: number; usd: number | null };
export type Cost = { usd: number; pricedTokens: number; unpricedTokens: number; lines: CostLine[] };

export const CACHE_WRITE_SHARE: number;
export const PRICES: PriceRule[];
export function priceOf(model: string, date?: string): Price | null;
export function rowCost(r: CostRow): number | null;
export function costOf(rows: CostRow[]): Cost;
export function formatUsd(usd: number, locale?: string): string;
