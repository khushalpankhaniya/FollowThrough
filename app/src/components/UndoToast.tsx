import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useUiStore } from '../store/uiStore';
import { useTheme } from '../theme/ThemeProvider';
import { RADII, SPACING } from '../theme/tokens';

export function UndoToast() {
  const toast = useUiStore((s) => s.toast);
  const dismissToast = useUiStore((s) => s.dismissToast);
  const { palette } = useTheme();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(dismissToast, 4500);
    return () => clearTimeout(timer);
  }, [toast, dismissToast]);

  if (!toast) return null;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.text,
          borderColor: palette.border,
        },
      ]}
    >
      <Text style={[styles.message, { color: palette.bg }]} numberOfLines={2}>
        {toast.message}
      </Text>
      {toast.actionLabel && toast.onAction ? (
        <Pressable
          onPress={() => {
            toast.onAction?.();
            dismissToast();
          }}
          style={styles.actionBtn}
        >
          <Text style={[styles.actionText, { color: palette.primaryText }]}>
            {toast.actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: SPACING[4],
    right: SPACING[4],
    bottom: 76,
    borderRadius: RADII.card,
    paddingHorizontal: SPACING[4],
    paddingVertical: SPACING[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING[3],
    elevation: 6,
  },
  message: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  actionBtn: {
    paddingHorizontal: SPACING[2],
    paddingVertical: 4,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
