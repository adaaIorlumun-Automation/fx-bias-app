-- FX Fundamental Bias App — database schema
-- Run this in the Supabase SQL editor to create the tables.

create table if not exists public.macro_events (
  id bigint generated always as identity primary key,
  currency text not null check (currency in ('USD','EUR','GBP','JPY','AUD','NZD','CAD','CHF')),
  indicator text not null,
  actual numeric,
  forecast numeric,
  previous numeric,
  impact text check (impact in ('High','Medium','Low')),
  released_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.currency_scores (
  id bigint generated always as identity primary key,
  currency text not null check (currency in ('USD','EUR','GBP','JPY','AUD','NZD','CAD','CHF')),
  total_score numeric(4,1) not null check (total_score between -10 and 10),
  previous_score numeric(4,1) not null,
  score_delta numeric(4,1) not null,
  pillars jsonb not null,
  bias text not null check (bias in ('Strongly Bullish','Bullish','Neutral','Bearish','Strongly Bearish')),
  confidence text not null check (confidence in ('High','Moderate','Low')),
  why_summary jsonb not null,
  watch_event text not null,
  recorded_at timestamptz not null default now()
);

create table if not exists public.alert_logs (
  id bigint generated always as identity primary key,
  alert_type text not null check (alert_type in ('daily','weekly','test')),
  message text not null,
  status text not null check (status in ('sent','failed')),
  sent_at timestamptz not null default now()
);

create index if not exists currency_scores_currency_recorded_idx
  on public.currency_scores (currency, recorded_at desc);

create index if not exists alert_logs_sent_at_idx
  on public.alert_logs (sent_at desc);
