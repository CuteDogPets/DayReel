import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts, gradients, MOODS, radius, type } from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'glass' | 'danger' | 'plain';
  icon?: IconName;
  badge?: string;
  disabled?: boolean;
  loading?: boolean;
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = 'primary', icon, badge, disabled, loading, size = 'lg', style }: ButtonProps) {
  const height = size === 'lg' ? 56 : 46;
  const textColor = variant === 'danger' ? colors.danger : colors.text;
  const content = loading ? (
    <ActivityIndicator color={colors.text} />
  ) : (
    <View style={styles.btnRow}>
      {icon && <Ionicons name={icon} size={19} color={textColor} style={{ marginRight: 8 }} />}
      <Text style={[styles.btnText, { color: textColor }]}>{title}</Text>
      {badge && (
        <View style={styles.btnBadge}>
          <Text style={styles.btnBadgeText}>{badge}</Text>
        </View>
      )}
    </View>
  );
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        { opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        style,
      ]}
    >
      {variant === 'primary' ? (
        <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.btn, { height }]}>
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.btn,
            { height },
            variant === 'secondary' && { backgroundColor: colors.surface2 },
            variant === 'glass' && { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: colors.strokeStrong },
            variant === 'danger' && { backgroundColor: 'rgba(244,63,94,0.12)' },
          ]}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function IconButton({ icon, onPress, style, size = 44 }: { icon: IconName; onPress: () => void; style?: StyleProp<ViewStyle>; size?: number }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.iconBtn, { width: size, height: size, opacity: pressed ? 0.7 : 1 }, style]}
    >
      <Ionicons name={icon} size={size * 0.48} color={colors.text} />
    </Pressable>
  );
}

/** iOS-style segmented control. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.segment, style]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segmentItem, active && styles.segmentActive]}>
            <Text style={[styles.segmentText, active && { color: colors.text }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function MoodPicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <View style={styles.moodRow}>
      {MOODS.map((m) => {
        const selected = value === m.value;
        return (
          <Pressable
            key={m.value}
            onPress={() => onChange(selected ? null : m.value)}
            style={[styles.moodItem, selected && { backgroundColor: m.color + '26', borderColor: m.color }]}
          >
            <Text style={[styles.moodEmoji, !selected && value !== null && { opacity: 0.45 }]}>{m.emoji}</Text>
            <Text style={[styles.moodLabel, selected && { color: colors.text }]}>{m.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={type.headline}>{title}</Text>
      {action && (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={[type.label, { color: colors.accent }]}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  btnRow: { flexDirection: 'row', alignItems: 'center' },
  btnText: { fontFamily: fonts.semibold, fontSize: 16, letterSpacing: -0.2 },
  btnBadge: { marginLeft: 8, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  btnBadgeText: { fontFamily: fonts.bold, fontSize: 10, color: colors.text, letterSpacing: 0.5 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 18, borderWidth: 1, borderColor: colors.stroke },
  iconBtn: { borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: 14, padding: 4 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10 },
  segmentActive: { backgroundColor: colors.surface3 },
  segmentText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.muted },
  moodRow: { flexDirection: 'row', gap: 8 },
  moodItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.stroke,
    backgroundColor: colors.surface2,
  },
  moodEmoji: { fontSize: 26 },
  moodLabel: { fontFamily: fonts.medium, color: colors.muted, fontSize: 11, marginTop: 6 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
});
