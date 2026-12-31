import { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDisplayDate, formatDisplayTime, formatLocalDate } from '../domain/dates';
import { getMonthGrid, shiftMonth } from '../domain/plan';
import { useTheme } from '../theme/ThemeProvider';
import { RADII, SPACING } from '../theme/tokens';
import { AppButton } from './AppPrimitives';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'] as const;

export function DateSelector({
  value,
  onChange,
  placeholder = 'Select date',
  showQuickToday = true,
  allowClear = true,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  showQuickToday?: boolean;
  allowClear?: boolean;
}) {
  const { palette } = useTheme();
  const [open, setOpen] = useState(false);

  const initialDate =
    value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : formatLocalDate(new Date());
  const [initY, initM] = initialDate.split('-').map(Number);
  const [cursor, setCursor] = useState({ year: initY, month: initM - 1 });

  const todayStr = formatLocalDate(new Date());
  const cells = getMonthGrid(cursor.year, cursor.month, 0);
  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const handleToggle = () => {
    if (!open) {
      const base = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayStr;
      const [y, m] = base.split('-').map(Number);
      setCursor({ year: y, month: m - 1 });
    }
    setOpen((prev) => !prev);
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.inlineRow}>
        <Pressable
          onPress={handleToggle}
          accessibilityRole="button"
          accessibilityLabel={value ? `Selected date ${formatDisplayDate(value)}` : placeholder}
          style={[
            styles.trigger,
            {
              backgroundColor: palette.bg,
              borderColor: open ? palette.primary : palette.border,
              flex: 1,
            },
          ]}
        >
          <Calendar size={16} color={palette.primaryText} />
          <Text
            style={{
              fontSize: 14,
              fontWeight: value ? '600' : '400',
              color: value ? palette.text : palette.textMuted,
            }}
          >
            {value ? formatDisplayDate(value) : placeholder}
          </Text>
        </Pressable>

        {showQuickToday ? (
          <AppButton
            variant="secondary"
            title="Today"
            onPress={() => {
              onChange(todayStr);
              setOpen(false);
            }}
          />
        ) : null}

        {allowClear && value ? (
          <Pressable
            onPress={() => {
              onChange('');
              setOpen(false);
            }}
            accessibilityLabel="Clear date"
            style={[styles.clearBtn, { borderColor: palette.border, backgroundColor: palette.bg }]}
          >
            <X size={16} color={palette.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {open ? (
        <View
          style={[
            styles.panel,
            { backgroundColor: palette.bg, borderColor: palette.border },
          ]}
        >
          <View style={styles.panelHeader}>
            <Pressable
              onPress={() => setCursor((c) => shiftMonth(c.year, c.month, -1))}
              style={styles.navBtn}
            >
              <ChevronLeft size={20} color={palette.text} />
            </Pressable>
            <Text style={[styles.panelTitle, { color: palette.text }]}>{monthLabel}</Text>
            <Pressable
              onPress={() => setCursor((c) => shiftMonth(c.year, c.month, 1))}
              style={styles.navBtn}
            >
              <ChevronRight size={20} color={palette.text} />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[styles.weekdayText, { color: palette.textMuted }]}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell) => {
              const selected = cell.dateStr === value;
              const isToday = cell.dateStr === todayStr;
              return (
                <Pressable
                  key={cell.dateStr}
                  onPress={() => {
                    onChange(cell.dateStr);
                    setOpen(false);
                  }}
                  style={[
                    styles.dayCell,
                    {
                      backgroundColor: selected
                        ? palette.primary
                        : isToday
                          ? palette.primarySoft
                          : 'transparent',
                      opacity: cell.inMonth ? 1 : 0.35,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: selected || isToday ? '700' : '500',
                      color: selected
                        ? palette.onPrimary
                        : isToday
                          ? palette.primaryText
                          : palette.text,
                    }}
                  >
                    {cell.dayNumber}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function parse24Hour(hhmm: string): { hour12: number; minute: string; ampm: 'AM' | 'PM' } {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) {
    return { hour12: 9, minute: '00', ampm: 'AM' };
  }
  const [h, m] = hhmm.split(':').map(Number);
  const ampm: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const snappedMin = String(Math.floor(m / 5) * 5).padStart(2, '0');
  return { hour12, minute: snappedMin, ampm };
}

function to24Hour(hour12: number, minute: string, ampm: 'AM' | 'PM'): string {
  let h24 = hour12 % 12;
  if (ampm === 'PM') h24 += 12;
  return `${String(h24).padStart(2, '0')}:${minute}`;
}

export function TimeSelector({
  value,
  onChange,
  placeholder = 'Select time',
  allowClear = true,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  allowClear?: boolean;
}) {
  const { palette } = useTheme();
  const [open, setOpen] = useState(false);
  const parsed = parse24Hour(value);
  const [hour12, setHour12] = useState<number>(parsed.hour12);
  const [minute, setMinute] = useState<string>(parsed.minute);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>(parsed.ampm);

  const handleToggle = () => {
    if (!open) {
      const p = parse24Hour(value);
      setHour12(p.hour12);
      setMinute(p.minute);
      setAmpm(p.ampm);
    }
    setOpen((prev) => !prev);
  };

  const handleConfirm = () => {
    onChange(to24Hour(hour12, minute, ampm));
    setOpen(false);
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.inlineRow}>
        <Pressable
          onPress={handleToggle}
          accessibilityRole="button"
          accessibilityLabel={value ? `Selected time ${formatDisplayTime(value)}` : placeholder}
          style={[
            styles.trigger,
            {
              backgroundColor: palette.bg,
              borderColor: open ? palette.primary : palette.border,
              flex: 1,
            },
          ]}
        >
          <Clock size={16} color={palette.primaryText} />
          <Text
            style={{
              fontSize: 14,
              fontWeight: value ? '600' : '400',
              color: value ? palette.text : palette.textMuted,
            }}
          >
            {value ? formatDisplayTime(value) : placeholder}
          </Text>
        </Pressable>

        {allowClear && value ? (
          <Pressable
            onPress={() => {
              onChange('');
              setOpen(false);
            }}
            accessibilityLabel="Clear time"
            style={[styles.clearBtn, { borderColor: palette.border, backgroundColor: palette.bg }]}
          >
            <X size={16} color={palette.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {open ? (
        <View
          style={[
            styles.panel,
            { backgroundColor: palette.bg, borderColor: palette.border },
          ]}
        >
          <View style={styles.panelHeader}>
            <Text style={[styles.panelTitle, { color: palette.text }]}>
              {hour12}:{minute} {ampm}
            </Text>
            <View style={styles.ampmRow}>
              {(['AM', 'PM'] as const).map((period) => {
                const active = ampm === period;
                return (
                  <Pressable
                    key={period}
                    onPress={() => setAmpm(period)}
                    style={[
                      styles.ampmBtn,
                      {
                        backgroundColor: active ? palette.primary : palette.surface,
                        borderColor: active ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: active ? palette.onPrimary : palette.text,
                      }}
                    >
                      {period}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>HOUR</Text>
          <View style={styles.gridWrap}>
            {HOURS_12.map((h) => {
              const active = hour12 === h;
              return (
                <Pressable
                  key={h}
                  onPress={() => setHour12(h)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? palette.primary : palette.surface,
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
                    {h}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>MINUTE</Text>
          <View style={styles.gridWrap}>
            {MINUTES.map((m) => {
              const active = minute === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMinute(m)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? palette.primary : palette.surface,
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
                    :{m}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.panelFooter}>
            <AppButton variant="secondary" title="Cancel" onPress={() => setOpen(false)} />
            <AppButton variant="primary" title="Set time" onPress={handleConfirm} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trigger: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADII.input,
    paddingHorizontal: SPACING[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearBtn: {
    width: 44,
    height: 44,
    borderWidth: 1,
    borderRadius: RADII.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    borderWidth: 1,
    borderRadius: RADII.card,
    padding: SPACING[3],
    gap: SPACING[2],
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panelTitle: { fontSize: 15, fontWeight: '700' },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row' },
  weekdayText: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.2857%',
    aspectRatio: 1,
    borderRadius: RADII.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: SPACING[1],
  },
  ampmRow: { flexDirection: 'row', gap: 6 },
  ampmBtn: {
    minWidth: 46,
    height: 32,
    borderWidth: 1,
    borderRadius: RADII.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    width: '23%',
    height: 36,
    borderWidth: 1,
    borderRadius: RADII.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
