import { Check, MoreHorizontal } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { SPACING } from '../theme/tokens';
import { AppBadge } from './AppPrimitives';

export interface ItemBadge {
  label: string;
  tone?: 'primary' | 'warning' | 'neutral';
  color?: string | null;
}

export function ItemRow({
  title,
  meta,
  badges,
  completed = false,
  onToggle,
  onPress,
  onMenuPress,
  isLast = false,
}: {
  title: string;
  meta?: string;
  badges?: ItemBadge[];
  completed?: boolean;
  onToggle?: () => void;
  onPress?: () => void;
  onMenuPress?: () => void;
  isLast?: boolean;
}) {
  const { palette } = useTheme();

  return (
    <View
      style={[
        styles.row,
        {
          borderBottomColor: palette.border,
          borderBottomWidth: isLast ? 0 : 1,
          opacity: completed ? 0.72 : 1,
        },
      ]}
    >
      {onToggle ? (
        <Pressable
          onPress={onToggle}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: completed }}
          accessibilityLabel={completed ? `Mark "${title}" as open` : `Mark "${title}" as done`}
          style={styles.checkboxHit}
        >
          <View
            style={[
              styles.checkboxBox,
              {
                borderColor: completed ? palette.primary : palette.textMuted,
                backgroundColor: completed ? palette.primary : 'transparent',
              },
            ]}
          >
            {completed ? <Check size={14} color={palette.onPrimary} strokeWidth={2.5} /> : null}
          </View>
        </Pressable>
      ) : null}

      <Pressable onPress={onPress} disabled={!onPress} style={styles.body}>
        <Text
          style={[
            styles.title,
            {
              color: completed ? palette.textMuted : palette.text,
              textDecorationLine: completed ? 'line-through' : 'none',
            },
          ]}
        >
          {title}
        </Text>
        {meta || (badges && badges.length > 0) ? (
          <View style={styles.metaRow}>
            {badges?.map((b, i) => (
              <AppBadge key={`${b.label}-${i}`} label={b.label} tone={b.tone} color={b.color} />
            ))}
            {meta ? (
              <Text style={[styles.meta, { color: palette.textMuted }]}>{meta}</Text>
            ) : null}
          </View>
        ) : null}
      </Pressable>

      {onMenuPress ? (
        <Pressable
          onPress={onMenuPress}
          accessibilityRole="button"
          accessibilityLabel={`More actions for ${title}`}
          style={styles.menuBtn}
        >
          <MoreHorizontal size={20} color={palette.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING[2],
    paddingHorizontal: SPACING[3],
    minHeight: 54,
    gap: SPACING[1],
  },
  checkboxHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    flexShrink: 1,
    paddingVertical: 4,
    gap: 3,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '500',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  meta: {
    fontSize: 13,
  },
  menuBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
