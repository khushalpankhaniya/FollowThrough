import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, Sparkles } from 'lucide-react';
import { Button } from '../../components';
import { useUpdateProfileMutation } from '../plan/queries';
import { useUiStore } from '../../store/uiStore';
import { markOnboardingDone } from './onboarding';

export function WelcomePage() {
  const navigate = useNavigate();
  const [minutes, setMinutes] = useState('180');
  const [saving, setSaving] = useState(false);
  const updateProfile = useUpdateProfileMutation();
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

  const handleEnter = async () => {
    setSaving(true);
    try {
      const parsed = Number(minutes);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 1440) {
        await updateProfile.mutateAsync({ day_capacity_minutes: parsed });
      }
    } finally {
      markOnboardingDone();
      setSaving(false);
      navigate('/today', { replace: true });
    }
  };

  const handleSkip = () => {
    markOnboardingDone();
    navigate('/today', { replace: true });
  };

  return (
    <div className="ft-welcome-page">
      <main className="ft-welcome-card" aria-labelledby="welcome-heading">
        <div className="ft-welcome-card__brand">
          <img src={logoSrc} alt="FollowThrough" style={{ height: 32, width: 'auto' }} />
          <p className="ft-welcome-card__motto">Plan less. Follow through more.</p>
        </div>

        <h1 id="welcome-heading" className="ft-welcome-card__title">
          A calm daily planner built for finishing what matters.
        </h1>
        <p className="ft-welcome-card__subtitle">
          No streaks, no guilt scores, and no cluttered boards. Just a clear view of today.
        </p>

        <div className="ft-welcome-pillars">
          <div className="ft-welcome-pillar">
            <Sparkles size={18} strokeWidth={2} className="ft-welcome-pillar__icon" aria-hidden="true" />
            <div>
              <h2 className="ft-welcome-pillar__title">Capture fast</h2>
              <p className="ft-welcome-pillar__desc">
                Drop thoughts into Inbox anytime. Undated tasks never become overdue.
              </p>
            </div>
          </div>

          <div className="ft-welcome-pillar">
            <CalendarDays size={18} strokeWidth={2} className="ft-welcome-pillar__icon" aria-hidden="true" />
            <div>
              <h2 className="ft-welcome-pillar__title">Plan calmly</h2>
              <p className="ft-welcome-pillar__desc">
                Pick up to 3 focus items, schedule your day, and track flexible routines.
              </p>
            </div>
          </div>

          <div className="ft-welcome-pillar">
            <CheckCircle2 size={18} strokeWidth={2} className="ft-welcome-pillar__icon" aria-hidden="true" />
            <div>
              <h2 className="ft-welcome-pillar__title">Recover without guilt</h2>
              <p className="ft-welcome-pillar__desc">
                Unfinished tasks wait calmly for your decision — move, shorten, or split them.
              </p>
            </div>
          </div>
        </div>

        <div className="ft-welcome-capacity">
          <p className="ft-label" style={{ margin: 0 }}>
            How much time do you usually have for planned tasks each day?
          </p>
          <div className="ft-workload__actions" style={{ alignItems: 'center' }}>
            {['120', '180', '240'].map((preset) => (
              <Button
                key={preset}
                variant={minutes === preset ? 'primary' : 'secondary'}
                onClick={() => setMinutes(preset)}
              >
                {preset} min
              </Button>
            ))}
            <input
              type="number"
              min={0}
              max={1440}
              aria-label="Daily available minutes"
              className="ft-input"
              style={{ width: 104 }}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </div>
          <p className="ft-section-meta" style={{ margin: 0 }}>
            You can change this anytime in Settings.
          </p>
        </div>

        <div className="ft-welcome-actions">
          <Button variant="primary" onClick={() => void handleEnter()} disabled={saving}>
            <span>{saving ? 'Starting…' : 'Enter FollowThrough'}</span>
            <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
          </Button>
          <Button variant="text" onClick={handleSkip}>
            Skip setup
          </Button>
          <Link
            to="/guide"
            onClick={markOnboardingDone}
            className="ft-btn ft-btn--text"
            style={{ textDecoration: 'none', marginLeft: 'auto' }}
          >
            <BookOpen size={16} strokeWidth={2} aria-hidden="true" />
            App Guide
          </Link>
        </div>
      </main>
    </div>
  );
}
