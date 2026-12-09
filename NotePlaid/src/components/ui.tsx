// Componentes de interfaz comunes: botones, cabecera, chips, tarjetas, estados vacíos y página.
import { Ionicons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { useResponsive } from '../lib/responsive';
import { radius, type IconName } from '../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../lib/theme-context';

// ---------- Botón de icono ----------

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** 'subtle' = círculo relleno suave, 'plain' = solo el icono, 'accent' = círculo relleno intenso. */
  variant?: 'subtle' | 'plain' | 'accent';
  size?: number;
  badge?: number;
  disabled?: boolean;
  color?: string;
};

export function IconButton({ icon, label, onPress, variant = 'subtle', size = 40, badge, disabled, color }: IconButtonProps) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const bg = variant === 'accent' ? colors.accent : variant === 'subtle' ? colors.subtle : 'transparent';
  const fg = color ?? (variant === 'accent' ? colors.onAccent : colors.text);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconBtn,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <Ionicons name={icon} size={Math.round(size * 0.5)} color={fg} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// ---------- Cabecera de pantalla ----------

type DrawerNavigation = { dispatch: (action: { type: string }) => void };

export function openDrawer(navigation: unknown) {
  (navigation as DrawerNavigation).dispatch({ type: 'OPEN_DRAWER' });
}

type HeaderProps = {
  title: string;
  subtitle?: string;
  /** Botón del menú a la izquierda (pantallas principales). */
  menu?: boolean;
  /** Botón de volver a la izquierda (pantallas apiladas). */
  back?: boolean;
  right?: ReactNode;
  /** Título grande alineado a la izquierda para pantallas principales. */
  large?: boolean;
};

export function ScreenHeader({ title, subtitle, menu, back, right, large }: HeaderProps) {
  const styles = useThemedStyles(makeStyles);
  const navigation = useNavigation();
  const { t } = useI18n();

  const left = menu ? (
    <IconButton icon="menu" label={t('common.menu')} onPress={() => openDrawer(navigation)} />
  ) : back ? (
    <IconButton icon="chevron-back" label={t('common.back')} onPress={() => router.back()} />
  ) : null;

  if (large) {
    return (
      <View style={styles.largeWrap}>
        <View style={styles.toolbar}>
          {left ?? <View />}
          <View style={styles.rightSlot}>{right}</View>
        </View>
        <Text style={styles.largeTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.toolbar}>
      <View style={styles.side}>{left}</View>
      <View style={styles.center}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.smallSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.side, styles.sideRight]}>{right}</View>
    </View>
  );
}

// ---------- Etiqueta de sección ----------

export function SectionLabel({ children, icon, right }: { children: string; icon?: IconName; right?: ReactNode }) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.sectionRow}>
      {icon ? <Ionicons name={icon} size={14} color={colors.muted} /> : null}
      <Text style={styles.sectionText}>{children}</Text>
      <View style={{ flex: 1 }} />
      {right}
    </View>
  );
}

// ---------- Estado vacío ----------

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={28} color={colors.muted} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {action}
    </View>
  );
}

// ---------- Chip ----------

type ChipProps = {
  label: string;
  icon?: IconName;
  active?: boolean;
  onPress: () => void;
  count?: number;
};

export function Chip({ label, icon, active, onPress, count }: ChipProps) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const fg = active ? colors.onAccent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      hitSlop={{ top: 6, bottom: 6 }}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && { opacity: 0.75 }]}
    >
      {icon ? <Ionicons name={icon} size={15} color={fg} /> : null}
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
      {count !== undefined ? <Text style={[styles.chipCount, { color: active ? colors.onAccent : colors.muted }]}>{count}</Text> : null}
    </Pressable>
  );
}

// ---------- Botón principal ----------

export function PrimaryButton({
  label,
  icon,
  onPress,
  disabled,
  tone = 'accent',
  style,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'accent' | 'danger';
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const bg = tone === 'danger' ? colors.danger : colors.accent;
  const fg = tone === 'danger' ? '#FFFFFF' : colors.onAccent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.primary, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }, style]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.primaryText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

// ---------- Página ----------

/** Contenedor de pantalla: zona segura, fondo del tema, margen lateral adaptable y ancho máximo. */
export function Page({ children, edges = ['top'], padded = true }: { children: ReactNode; edges?: Edge[]; padded?: boolean }) {
  const colors = useColors();
  const r = useResponsive();
  return (
    <SafeAreaView
      edges={edges}
      style={{
        flex: 1,
        width: '100%',
        maxWidth: r.contentWidth,
        alignSelf: 'center',
        backgroundColor: colors.background,
        paddingHorizontal: padded ? r.gutter : 0,
      }}
    >
      {children}
    </SafeAreaView>
  );
}

// ---------- Tarjeta ----------

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useThemedStyles(makeStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    iconBtn: { alignItems: 'center', justifyContent: 'center' },
    badge: {
      position: 'absolute',
      top: -2,
      right: -2,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      paddingHorizontal: 4,
      backgroundColor: colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },

    toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, paddingVertical: 6 },
    side: { width: 88, flexDirection: 'row', alignItems: 'center' },
    sideRight: { justifyContent: 'flex-end', gap: 8 },
    rightSlot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    center: { flex: 1, alignItems: 'center' },
    title: { fontSize: 17, fontWeight: '600', color: colors.text },
    smallSubtitle: { fontSize: 12, color: colors.muted, marginTop: 1 },
    largeWrap: { paddingBottom: 4 },
    largeTitle: { fontSize: 30, fontWeight: '700', color: colors.text, letterSpacing: -0.5, marginTop: 6 },
    subtitle: { fontSize: 14, color: colors.muted, marginTop: 2 },

    sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 20, marginBottom: 8 },
    sectionText: { fontSize: 12, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },

    empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 8 },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.subtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.text, textAlign: 'center' },
    emptyBody: { fontSize: 14, lineHeight: 20, color: colors.muted, textAlign: 'center' },

    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      height: 36,
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
    chipText: { fontSize: 14, fontWeight: '500' },
    chipCount: { fontSize: 12, fontWeight: '600' },

    primary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 50,
      borderRadius: radius.md,
      paddingHorizontal: 18,
    },
    primaryText: { fontSize: 16, fontWeight: '600' },

    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
    },
  });
