import { useState } from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, Sparkles } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppButton, AppCard } from '../components/AppPrimitives';
import { useUpdateProfileMutation } from '../features/plan/queries';
import { useOnboardingStore } from '../store/onboardingStore';
import { useTheme } from '../theme/ThemeProvider';
import { RADII, SPACING } from '../theme/tokens';

export function WelcomeScreen({ onDone }: { onDone: () => void }) {
  const { palette } = useTheme();
  const markDone = useOnboardingStore((s) => s.markDone);
  const updateProfile = useUpdateProfileMutation();
  const [minutes, setMinutes] = useState('180');
  const [saving, setSaving] = useState(false);

  const handleEnter = async () => {
    setSaving(true);
    try {
      const parsed = Number(minutes);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 1440) {
        await updateProfile.mutateAsync({ day_capacity_minutes: parsed });
      }
    } finally {
      markDone();
      setSaving(false);
      onDone();
    }
  };

  const handleSkip = () => {
    markDone();
    onDone();
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.container}
    >
      <AppCard style={{ gap: SPACING[4] }}>
        <View style={{ gap: 4 }}>
          <Text style={[styles.brand, { color: palette.primaryText }]}>FollowThrough</Text>
          <Text style={[styles.motto, { color: palette.textMuted }]}>
            Plan less. Follow through more.
          </Text>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={[styles.title, { color: palette.text }]}>
            A calm daily planner built for finishing what matters.
          </Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            No streaks, no guilt scores, and no cluttered boards. Just a clear view of today.
          </Text>
        </View>

        <View
          style={[
            styles.pillars,
            { backgroundColor: palette.bg, borderColor: palette.border },
          ]}
        >
          <View style={styles.pillarRow}>
            <Sparkles size={18} color={palette.primaryText} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.pillarTitle, { color: palette.text }]}>Capture fast</Text>
              <Text style={[styles.pillarDesc, { color: palette.textMuted }]}>
                Drop thoughts into Inbox anytime. Undated tasks never become overdue.
              </Text>
            </View>
          </View>

          <View style={styles.pillarRow}>
            <CalendarDays size={18} color={palette.primaryText} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.pillarTitle, { color: palette.text }]}>Plan calmly</Text>
              <Text style={[styles.pillarDesc, { color: palette.textMuted }]}>
                Pick up to 3 focus items, schedule your day, and track flexible routines.
              </Text>
            </View>
          </View>

          <View style={styles.pillarRow}>
            <CheckCircle2 size={18} color={palette.primaryText} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.pillarTitle, { color: palette.text }]}>
                Recover without guilt
              </Text>
              <Text style={[styles.pillarDesc, { color: palette.textMuted }]}>
                Unfinished tasks wait calmly for your decision — move, shorten, or split them.
              </Text>
            </View>
          </View>
        </View>

        <View style={{ gap: SPACING[2] }}>
          <Text style={[styles.label, { color: palette.text }]}>
            Daily available minutes
          </Text>
          <View style={styles.presetRow}>
            {['120', '180', '240'].map((preset) => {
              const active = minutes === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setMinutes(preset)}
                  style={[
                    styles.presetBtn,
                    {
                      backgroundColor: active ? palette.primary : palette.bg,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: active ? palette.onPrimary : palette.text,
                    }}
                  >
                    {preset} min
                  </Text>
                </Pressable>
              );
            })}
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.bg,
                  borderColor: palette.border,
                  color: palette.text,
                },
              ]}
              keyboardType="number-pad"
              value={minutes}
              onChangeText={setMinutes}
            />
          </View>
          <Text style={{ fontSize: 12, color: palette.textMuted }}>
            You can change this anytime in Settings.
          </Text>
        </View>

        <View style={[styles.actions, { borderTopColor: palette.border }]}>
          <AppButton
            variant="primary"
            title={saving ? 'Starting…' : 'Enter FollowThrough'}
            icon={<ArrowRight size={16} color={palette.onPrimary} />}
            onPress={() => void handleEnter()}
            disabled={saving}
          />
          <AppButton variant="text" title="Skip setup" onPress={handleSkip} />
        </View>
      </AppCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING[4],
  },
  brand: { fontSize: 20, fontWeight: '700' },
  motto: { fontSize: 13 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  subtitle: { fontSize: 14, lineHeight: 20 },
  pillars: {
    borderWidth: 1,
    borderRadius: RADII.card,
    padding: SPACING[3],
    gap: SPACING[3],
  },
  pillarRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING[3] },
  pillarTitle: { fontSize: 14, fontWeight: '600' },
  pillarDesc: { fontSize: 13, lineHeight: 18 },
  label: { fontSize: 14, fontWeight: '600' },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  presetBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADII.input,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    width: 84,
    minHeight: 40,
    borderWidth: 1,
    borderRadius: RADII.input,
    paddingHorizontal: 10,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING[2],
    paddingTop: SPACING[3],
    borderTopWidth: 1,
    alignItems: 'center',
  },
});
