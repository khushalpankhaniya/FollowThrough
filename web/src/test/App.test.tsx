import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { formatDisplayTime, formatLocalDate, formatLocalTime } from '../domain/dates';

vi.mock('../lib/env', () => ({
  env: { supabaseUrl: '', supabasePublishableKey: '' },
  hasSupabaseConfig: () => false,
}));

describe('FollowThrough Phase 0', () => {
  it('shows Welcome on first visit and enters Today cleanly', async () => {
    window.localStorage.removeItem('ft_onboarding_done');
    window.history.pushState({}, '', '/');
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: /A calm daily planner/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Enter FollowThrough/i }));

    expect(await screen.findByRole('heading', { name: /Good / })).toBeInTheDocument();
    expect(window.localStorage.getItem('ft_onboarding_done')).toBe('1');
    expect(screen.getAllByRole('link', { name: 'Today' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: 'Plan' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: 'My Stuff' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: 'Progress' }).length).toBeGreaterThanOrEqual(1);
  });

  it('goes directly to Today for returning users without redirecting', async () => {
    window.localStorage.setItem('ft_onboarding_done', '1');
    window.history.pushState({}, '', '/');
    render(<App />);

    expect(await screen.findByRole('heading', { name: /Good / })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/today');
  });

  it('redirects unknown 404 routes to the main Today page', async () => {
    window.history.pushState({}, '', '/non-existent-route');
    render(<App />);

    expect(await screen.findByRole('heading', { name: /Good / })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/today');
  });

  it('renders the /guide page and keeps it accessible from the footer navigation', () => {
    window.history.pushState({}, '', '/guide');
    render(<App />);

    expect(screen.getByRole('heading', { name: 'How FollowThrough Works' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'App Guide' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /about/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('formats local dates and times without toISOString', () => {
    const sample = new Date(2026, 11, 30, 9, 5);
    expect(formatLocalDate(sample)).toBe('2026-12-30');
    expect(formatLocalTime(sample)).toBe('09:05');
    expect(formatDisplayTime('20:30')).toBe('8:30 PM');
    expect(formatDisplayTime('00:05')).toBe('12:05 AM');
    expect(formatDisplayTime('12:00')).toBe('12:00 PM');
  });
});
