import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { RADII, SPACING } from '../theme/tokens';

export function AppCard({
  children,
  accent,
  style,
}: {
  children: ReactNode;
  accent?: 'primary' | 'warning';
  style?: ViewStyle;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          borderWidth: 1,
          borderRadius: RADII.card,
          padding: SPACING[4],
        },
        accent === 'primary' && { borderLeftWidth: 3, borderLeftColor: palette.primary },
        accent === 'warning' && { borderLeftWidth: 3, borderLeftColor: palette.warning },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  fullWidth = false,
  icon,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'text' | 'danger';
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
}) {
  const { palette } = useTheme();

  const bg =
    variant === 'primary'
      ? palette.primary
      : variant === 'secondary'
        ? palette.surface
        : 'transparent';
  const border =
    variant === 'secondary'
      ? palette.border
      : variant === 'danger'
        ? palette.danger
        : 'transparent';
  const textColor =
    variant === 'primary'
      ? palette.onPrimary
      : variant === 'text'
        ? palette.primaryText
        : variant === 'danger'
          ? palette.danger
          : palette.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: variant === 'secondary' || variant === 'danger' ? 1 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
          alignSelf: fullWidth ? 'stretch' : 'auto',
          paddingHorizontal: variant === 'text' ? SPACING[2] : SPACING[4],
        },
      ]}
    >
      {icon}
      <Text style={[styles.btnText, { color: textColor }]} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

export function AppBadge({
  label,
  tone = 'neutral',
  color,
}: {
  label: string;
  tone?: 'primary' | 'warning' | 'neutral';
  color?: string | null;
}) {
  const { palette } = useTheme();

  const bg = color
    ? `${color}22`
    : tone === 'primary'
      ? palette.primarySoft
      : tone === 'warning'
        ? palette.warningBg
        : palette.bg;
  const borderColor = color
    ? `${color}55`
    : tone === 'neutral'
      ? palette.border
      : 'transparent';
  const textColor = color
    ? palette.text
    : tone === 'primary'
      ? palette.primaryText
      : tone === 'warning'
        ? palette.warning
        : palette.textMuted;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: borderColor === 'transparent' ? 0 : 1,
        },
      ]}
    >
      {color ? <View style={[styles.badgeDot, { backgroundColor: color }]} /> : null}
      <Text style={[styles.badgeText, { color: textColor }]}>{label}</Text>
    </View>
  );
}

export function SectionHeader({ title, meta }: { title: string; meta?: string }) {
  const { palette } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: palette.text }]}>{title}</Text>
      {meta ? <Text style={[styles.sectionMeta, { color: palette.textMuted }]}>{meta}</Text> : null}
    </View>
  );
}

export function ProgressBar({ value, max }: { value: number; max: number }) {
  const { palette } = useTheme();
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <View style={[styles.progressTrack, { backgroundColor: palette.primarySoft }]}>
      <View
        style={[
          styles.progressFill,
          { backgroundColor: palette.primary, width: `${pct}%` },
        ]}
      />
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  const { palette } = useTheme();
  return (
    <AppCard style={styles.emptyCard}>
      <View style={{ marginBottom: SPACING[1] }}>{icon}</View>
      <Text style={[styles.emptyTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.emptyDesc, { color: palette.textMuted }]}>{description}</Text>
      {action ? <View style={{ marginTop: SPACING[2] }}>{action}</View> : null}
    </AppCard>
  );
}

export function AppModalSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet = width >= 720;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.backdrop, isTablet && styles.backdropTablet]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              maxWidth: isTablet ? 560 : '100%',
              borderRadius: isTablet ? 16 : RADII.sheet,
              borderBottomLeftRadius: isTablet ? 16 : 0,
              borderBottomRightRadius: isTablet ? 16 : 0,
            },
          ]}
        >
          <View style={[styles.sheetHeader, { borderBottomColor: palette.border }]}>
            <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={2}>
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={styles.closeBtn}
            >
              <X size={20} color={palette.textMuted} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: Math.max(SPACING[4], insets.bottom + SPACING[3]) }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 42,
    borderRadius: RADII.input,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING[1],
    flexShrink: 0,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING[2],
    marginTop: SPACING[4],
    marginBottom: SPACING[2],
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    flexShrink: 1,
  },
  sectionMeta: {
    fontSize: 13,
    flexShrink: 1,
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: SPACING[8],
    gap: SPACING[2],
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 20,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 14, 12, 0.55)',
    justifyContent: 'flex-end',
  },
  backdropTablet: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING[4],
  },
  sheet: {
    width: '100%',
    maxHeight: '88%',
    borderWidth: 1,
    paddingHorizontal: SPACING[4],
    paddingTop: SPACING[4],
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: SPACING[3],
    marginBottom: SPACING[3],
    borderBottomWidth: 1,
    gap: SPACING[2],
  },
  sheetTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
