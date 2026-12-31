import { RefreshCw, WifiOff } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { flushOutbox, useOutboxSync } from '../lib/outbox';
import { useOutboxStore } from '../store/outboxStore';
import { useTheme } from '../theme/ThemeProvider';
import { RADII, SPACING } from '../theme/tokens';

export function SyncBanner() {
  const { isOnline } = useOutboxSync();
  const items = useOutboxStore((s) => s.items);
  const isFlushing = useOutboxStore((s) => s.isFlushing);
  const { palette } = useTheme();

  const failedItems = items.filter((i) => i.lastError !== null);

  if (isOnline && items.length === 0) return null;

  if (!isOnline) {
    return (
      <View style={[styles.banner, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <WifiOff size={15} color={palette.textMuted} />
        <Text style={[styles.text, { color: palette.textMuted }]}>
          Offline{items.length > 0 ? ` · ${items.length} waiting to sync` : ' · Viewing saved data'}
        </Text>
      </View>
    );
  }

  if (failedItems.length > 0) {
    return (
      <View
        style={[
          styles.banner,
          { backgroundColor: palette.warningBg, borderColor: palette.warning },
        ]}
      >
        <Text style={[styles.text, { color: palette.warning, flex: 1 }]}>
          Could not sync {failedItems.length} change(s). Saved locally.
        </Text>
        <Pressable onPress={() => void flushOutbox()} style={styles.retryBtn}>
          <RefreshCw size={14} color={palette.warning} />
          <Text style={[styles.retryText, { color: palette.warning }]}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.banner, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Text style={[styles.text, { color: palette.textMuted }]}>
        {isFlushing ? 'Syncing changes…' : `${items.length} change(s) waiting to sync`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
    paddingHorizontal: SPACING[3],
    paddingVertical: SPACING[2],
    borderRadius: RADII.input,
    borderWidth: 1,
    marginBottom: SPACING[3],
  },
  text: {
    fontSize: 13,
    fontWeight: '500',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: SPACING[2],
    paddingVertical: 4,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
