import { MoreHorizontal } from 'lucide-react';
import { getCategoryBadgeStyle } from '../features/lists/colors';
import { Checkbox } from './Checkbox';

export interface ItemRowBadge {
  label: string;
  tone?: 'primary' | 'warning' | 'neutral' | 'routine' | 'plan';
  color?: string | null;
}

export interface ItemRowProps {
  title: string;
  meta?: string;
  badges?: ItemRowBadge[];
  accent?: 'primary';
  completed?: boolean;
  onToggle?: (next: boolean) => void;
  onPress?: () => void;
  onMenuClick?: () => void;
}

export function ItemRow({
  title,
  meta,
  badges,
  accent,
  completed = false,
  onToggle,
  onPress,
  onMenuClick,
}: ItemRowProps) {
  const hasMetaRow = Boolean(meta || (badges && badges.length > 0));

  const renderMetaRow = () => {
    if (!hasMetaRow) return null;
    return (
      <span className="ft-item-row__meta-row">
        {badges?.map((badge, index) => (
          <span
            key={`${badge.label}-${index}`}
            className={`ft-badge ft-badge--${badge.tone ?? 'neutral'}`}
            style={getCategoryBadgeStyle(badge.color)}
          >
            {badge.color ? (
              <span
                className="ft-badge__dot"
                style={{ backgroundColor: badge.color }}
                aria-hidden="true"
              />
            ) : null}
            {badge.label}
          </span>
        ))}
        {meta ? <span className="ft-item-row__meta">{meta}</span> : null}
      </span>
    );
  };

  return (
    <div
      className={`ft-item-row ${completed ? 'ft-item-row--completed' : ''} ${
        accent === 'primary' ? 'ft-item-row--accent-primary' : ''
      }`}
    >
      {onToggle ? (
        <Checkbox
          checked={completed}
          onChange={onToggle}
          label={completed ? `Mark "${title}" as open` : `Mark "${title}" as done`}
        />
      ) : null}
      {onPress ? (
        <button type="button" className="ft-item-row__press" onClick={onPress}>
          <span
            className={`ft-item-row__title ${completed ? 'ft-item-row__title--completed' : ''}`}
          >
            {title}
          </span>
          {renderMetaRow()}
        </button>
      ) : (
        <div className="ft-item-row__body">
          <p className={`ft-item-row__title ${completed ? 'ft-item-row__title--completed' : ''}`}>
            {title}
          </p>
          {renderMetaRow()}
        </div>
      )}
      {onMenuClick ? (
        <button
          type="button"
          className="ft-icon-btn ft-item-row__action"
          aria-label={`More actions for ${title}`}
          title="More actions"
          onClick={onMenuClick}
        >
          <MoreHorizontal size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
