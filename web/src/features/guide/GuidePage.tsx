import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '../../components';
import { useUiStore } from '../../store/uiStore';

const WEEK_DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const ROUTINE_VISUALS = [
  {
    name: 'Every day',
    dots: [true, true, true, true, true, true, true],
    rule: 'Due every day',
    example: 'Evening walk at 6:30 PM',
  },
  {
    name: 'Selected days',
    dots: [true, false, true, false, true, false, false],
    rule: 'Due on chosen weekdays (Mon, Wed, Fri)',
    example: 'Water plants',
  },
  {
    name: 'Every N days',
    dots: [true, false, false, true, false, false, true],
    rule: 'Counted from start date (e.g. every 3 days)',
    example: 'Change bedsheets',
  },
  {
    name: 'Weekly',
    dots: [false, false, false, false, false, false, true],
    rule: 'One chosen day each week',
    example: 'Sunday budget review',
  },
  {
    name: 'X times per week',
    dots: null,
    badge: '3× / week target',
    rule: 'No fixed days · 2 in 1 day counts as 2 · never missed',
    example: 'Strength workout 3× per week',
  },
  {
    name: 'Monthly',
    dots: null,
    badge: 'Day 31 (Feb → 28/29)',
    rule: 'Uses last day of shorter months automatically',
    example: 'Pay rent on the 31st',
  },
  {
    name: 'Flexible',
    dots: null,
    badge: 'Anytime · No target',
    rule: 'Optional habit, never creates daily tasks or missed items',
    example: 'Declutter one drawer',
  },
] as const;

type SectionId = 'flow' | 'capacity' | 'sync' | 'routines' | 'screens';

const ALL_SECTIONS: SectionId[] = ['flow', 'capacity', 'sync', 'routines', 'screens'];

function CollapsibleCard({
  title,
  meta,
  open,
  onToggle,
  children,
}: {
  title: string;
  meta: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="ft-today-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--ft-space-2)',
          width: '100%',
          background: 'transparent',
          border: 'none',
          padding: 0,
          paddingBottom: open ? 'var(--ft-space-2)' : 0,
          borderBottom: open ? '1px solid var(--ft-border)' : 'none',
          textAlign: 'left',
          cursor: 'pointer',
          color: 'var(--ft-text)',
        }}
      >
        <div>
          <h2 className="ft-section-title">{title}</h2>
          <span className="ft-section-meta">{meta}</span>
        </div>
        {open ? (
          <ChevronDown size={20} strokeWidth={2} aria-hidden="true" />
        ) : (
          <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
        )}
      </button>
      {open ? children : null}
    </div>
  );
}

export function GuidePage() {
  const [openSections, setOpenSections] = useState<Record<SectionId, boolean>>({
    flow: true,
    capacity: true,
    sync: true,
    routines: true,
    screens: true,
  });

  const toggleSection = (id: SectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAll = (nextOpen: boolean) => {
    setOpenSections(
      ALL_SECTIONS.reduce(
        (acc, key) => ({ ...acc, [key]: nextOpen }),
        {} as Record<SectionId, boolean>,
      ),
    );
  };

  const theme = useUiStore((s) => s.theme);
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const logoSrc = isDark
    ? '/brand/logo-for-dark-background.svg'
    : '/brand/logo-for-light-background.svg';

  return (
    <section aria-labelledby="guide-heading">
      <header className="ft-page-header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--ft-space-2)' }}>
          <img
            src={logoSrc}
            alt="FollowThrough"
            style={{ height: 32, width: 'auto', alignSelf: 'flex-start' }}
          />
          <h1 id="guide-heading" className="ft-page-title">
            How FollowThrough Works
          </h1>
          <p className="ft-page-subtitle">
            Plan less. Follow through more. Visual guide to the whole app in simple English.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--ft-space-2)', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={() => setAll(true)}>
            Expand all
          </Button>
          <Button variant="secondary" onClick={() => setAll(false)}>
            Collapse all
          </Button>
        </div>
      </header>

      <div className="ft-dash-col">
        {/* 1. Visual SVG End-to-End Flowchart */}
        <CollapsibleCard
          title="1. End-to-end app flow"
          meta="Follow one task from capture to completion or calm recovery"
          open={openSections.flow}
          onToggle={() => toggleSection('flow')}
        >
          <div className="ft-svg-wrap">
            <svg
              className="ft-svg-diagram"
              viewBox="0 0 880 230"
              role="img"
              aria-label="Flowchart: Add task -> Inbox or Plan -> Today Dashboard -> Completed & Progress, with Recovery loop for missed items"
            >
              <defs>
                <marker
                  id="ft-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-text-muted)" />
                </marker>
              </defs>

              {/* Node 1: Capture */}
              <rect x="10" y="30" width="150" height="72" rx="12" fill="var(--ft-primary)" />
              <text x="85" y="58" textAnchor="middle" fill="var(--ft-on-primary)" fontSize="14" fontWeight="700">
                1. + Add
              </text>
              <text x="85" y="80" textAnchor="middle" fill="var(--ft-on-primary)" fontSize="12">
                Title only or details
              </text>

              {/* Arrow 1 -> 2 */}
              <line x1="160" y1="66" x2="210" y2="66" stroke="var(--ft-text-muted)" strokeWidth="2" markerEnd="url(#ft-arrow)" />

              {/* Node 2: Inbox / Plan */}
              <rect x="216" y="16" width="170" height="100" rx="12" fill="var(--ft-bg)" stroke="var(--ft-border)" strokeWidth="1.5" />
              <text x="301" y="44" textAnchor="middle" fill="var(--ft-text)" fontSize="14" fontWeight="700">
                2. Inbox or Plan
              </text>
              <text x="301" y="66" textAnchor="middle" fill="var(--ft-text-muted)" fontSize="12">
                No date → Inbox
              </text>
              <text x="301" y="86" textAnchor="middle" fill="var(--ft-text-muted)" fontSize="12">
                Dated → Week / Month
              </text>

              {/* Arrow 2 -> 3 */}
              <line x1="386" y1="66" x2="436" y2="66" stroke="var(--ft-text-muted)" strokeWidth="2" markerEnd="url(#ft-arrow)" />

              {/* Node 3: Today */}
              <rect x="442" y="16" width="180" height="100" rx="12" fill="var(--ft-primary-soft)" stroke="var(--ft-primary)" strokeWidth="1.5" />
              <text x="532" y="44" textAnchor="middle" fill="var(--ft-primary-text)" fontSize="14" fontWeight="700">
                3. Today Dashboard
              </text>
              <text x="532" y="66" textAnchor="middle" fill="var(--ft-text)" fontSize="12">
                3 Focus · Timed · Anytime
              </text>
              <text x="532" y="86" textAnchor="middle" fill="var(--ft-text)" fontSize="12">
                Workload &amp; Routines
              </text>

              {/* Arrow 3 -> 4 */}
              <line x1="622" y1="66" x2="672" y2="66" stroke="var(--ft-text-muted)" strokeWidth="2" markerEnd="url(#ft-arrow)" />

              {/* Node 4: Progress */}
              <rect x="678" y="30" width="190" height="72" rx="12" fill="var(--ft-bg)" stroke="var(--ft-border)" strokeWidth="1.5" />
              <text x="773" y="58" textAnchor="middle" fill="var(--ft-text)" fontSize="14" fontWeight="700">
                4. Done &amp; Progress
              </text>
              <text x="773" y="80" textAnchor="middle" fill="var(--ft-text-muted)" fontSize="12">
                Heatmap · Reflection · History
              </text>

              {/* Recovery Loop below */}
              <path d="M 532 116 L 532 150" stroke="var(--ft-text-muted)" strokeWidth="2" markerEnd="url(#ft-arrow)" />
              <rect x="260" y="154" width="440" height="64" rx="12" fill="var(--ft-warning-bg)" stroke="var(--ft-warning)" strokeWidth="1.5" />
              <text x="480" y="178" textAnchor="middle" fill="var(--ft-warning)" fontSize="13" fontWeight="700">
                Left over next day? → &quot;Still on your list&quot; (Recovery)
              </text>
              <text x="480" y="198" textAnchor="middle" fill="var(--ft-warning)" fontSize="12">
                Move (Today/Tomorrow/Inbox) · Shorten · Split (Part 1 &amp; 2) · Skip · Done
              </text>
              <path d="M 260 186 L 140 186 L 140 110" fill="none" stroke="var(--ft-warning)" strokeWidth="1.5" strokeDasharray="4 4" markerEnd="url(#ft-arrow)" />
            </svg>
          </div>
        </CollapsibleCard>

        {/* 2. Day Types Capacity Bar Chart & Recovery Decision Flow */}
        <div className="ft-dash-columns">
          <CollapsibleCard
            title="2. Day types & capacity chart"
            meta="Adjust Today to match your real energy"
            open={openSections.capacity}
            onToggle={() => toggleSection('capacity')}
          >
            <div className="ft-bar-chart">
              <div className="ft-bar-row">
                <div className="ft-bar-row__top">
                  <span>Normal day</span>
                  <span>180 min (100%)</span>
                </div>
                <div className="ft-bar-row__track">
                  <div className="ft-bar-row__fill" style={{ width: '100%' }} />
                </div>
                <span className="ft-section-meta">
                  Example: 3 work tasks (120m) + walk (20m) = 140/180m.
                </span>
              </div>

              <div className="ft-bar-row">
                <div className="ft-bar-row__top">
                  <span>Light day</span>
                  <span>90 min (50%)</span>
                </div>
                <div className="ft-bar-row__track">
                  <div className="ft-bar-row__fill ft-bar-row__fill--light" style={{ width: '50%' }} />
                </div>
                <span className="ft-section-meta">
                  Halves capacity and helps you move extra tasks to Tomorrow or Inbox.
                </span>
              </div>

              <div className="ft-bar-row">
                <div className="ft-bar-row__top">
                  <span>Rest day</span>
                  <span>0 min (0%)</span>
                </div>
                <div className="ft-bar-row__track">
                  <div className="ft-bar-row__fill" style={{ width: '0%' }} />
                </div>
                <span className="ft-section-meta">
                  Zero planned workload. Routines are optional and never counted as missed.
                </span>
              </div>
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="3. Offline sync & backup pipeline"
            meta="How your data stays safe everywhere"
            open={openSections.sync}
            onToggle={() => toggleSection('sync')}
          >
            <div className="ft-stack">
              <div className="ft-flow-step">
                <span className="ft-flow-step__badge">Step 1 · Instant UI</span>
                <p className="ft-flow-step__title">Saved locally first</p>
                <p className="ft-flow-step__desc">
                  Adding or completing an item updates the screen immediately and saves to local cache.
                </p>
              </div>
              <div className="ft-flow-step">
                <span className="ft-flow-step__badge">Step 2 · Outbox Queue</span>
                <p className="ft-flow-step__title">Safe offline retries</p>
                <p className="ft-flow-step__desc">
                  If offline, changes wait in order and sync once to Supabase when you reconnect.
                </p>
              </div>
              <div className="ft-flow-step">
                <span className="ft-flow-step__badge">Step 3 · JSON Backup</span>
                <p className="ft-flow-step__title">Export &amp; Import in Settings</p>
                <p className="ft-flow-step__desc">
                  Download a JSON file anytime, or import with preview &amp; confirmation.
                </p>
              </div>
            </div>
          </CollapsibleCard>
        </div>

        {/* 4. Visual 7-Routine Types Matrix */}
        <CollapsibleCard
          title="4. Routine patterns (visual guide)"
          meta="Each routine shows when it appears; editing a schedule keeps past history"
          open={openSections.routines}
          onToggle={() => toggleSection('routines')}
        >
          <div className="ft-routine-visual-grid">
            {ROUTINE_VISUALS.map((r) => (
              <div key={r.name} className="ft-routine-visual-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ color: 'var(--ft-text)' }}>{r.name}</strong>
                  {'badge' in r && r.badge ? (
                    <span className="ft-pill ft-pill--active" style={{ minHeight: 26, padding: '2px 10px', fontSize: '0.75rem' }}>
                      {r.badge}
                    </span>
                  ) : null}
                </div>

                {r.dots ? (
                  <div className="ft-week-dots" aria-hidden="true">
                    {r.dots.map((on, i) => (
                      <span key={i} className={`ft-week-dot ${on ? 'ft-week-dot--on' : ''}`}>
                        {WEEK_DAYS[i]}
                      </span>
                    ))}
                  </div>
                ) : null}

                <span className="ft-section-meta">{r.rule}</span>
                <span style={{ fontSize: '0.8125rem', color: 'var(--ft-primary)' }}>
                  Example: {r.example}
                </span>
              </div>
            ))}
          </div>
        </CollapsibleCard>

        {/* 5. Screens Quick Reference */}
        <CollapsibleCard
          title="5. Screens at a glance"
          meta="Where to go for each job"
          open={openSections.screens}
          onToggle={() => toggleSection('screens')}
        >
          <div className="ft-table-wrap">
            <table className="ft-table">
              <thead>
                <tr>
                  <th>Tab</th>
                  <th>Main job</th>
                  <th>Real example</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Today</strong></td>
                  <td>Execute today calmly</td>
                  <td style={{ color: 'var(--ft-text-muted)' }}>Pin 3 priorities, check off timed calls, do evening check-in.</td>
                </tr>
                <tr>
                  <td><strong>Plan</strong></td>
                  <td>Shape your Week or Month</td>
                  <td style={{ color: 'var(--ft-text-muted)' }}>Switch to Month, tap next Friday, move an Inbox task there.</td>
                </tr>
                <tr>
                  <td><strong>My Stuff</strong></td>
                  <td>Organize &amp; search everything</td>
                  <td style={{ color: 'var(--ft-text-muted)' }}>Search &quot;bill&quot;, manage Categories, pause a routine, check Archive.</td>
                </tr>
                <tr>
                  <td><strong>Progress</strong></td>
                  <td>See wins without streak pressure</td>
                  <td style={{ color: 'var(--ft-text-muted)' }}>View 35-day heatmap, search history, write weekly reflection.</td>
                </tr>
                <tr>
                  <td><strong>Settings</strong></td>
                  <td>Customize &amp; back up</td>
                  <td style={{ color: 'var(--ft-text-muted)' }}>Set 180 min/day, Monday start, Dark theme, Export JSON.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CollapsibleCard>
      </div>
    </section>
  );
}
