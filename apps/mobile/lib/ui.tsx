import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { colors, fonts, radius } from "./theme";

const CREDIT_LINKS = {
  linkedin: "https://www.linkedin.com/in/rifqi-tjahjono/",
  website: "https://rifqi-tjahyono.com/",
} as const;

/** Product attribution. Matches web CreditFooter; visual rules: docs/DESIGN_GUIDELINES.md §5.11. */
export function CreditFooter() {
  return (
    <View style={styles.creditFooter}>
      <Text style={styles.creditText}>Developed, managed, and maintained by Rifqi Tjahyono</Text>
      <View style={styles.creditLinks} accessibilityRole="toolbar" accessibilityLabel="Rifqi Tjahyono online">
        <Pressable
          onPress={() => void Linking.openURL(CREDIT_LINKS.linkedin)}
          style={({ pressed }) => [styles.creditLink, pressed && { opacity: 0.82 }]}
          accessibilityRole="link"
          accessibilityLabel="Rifqi Tjahyono on LinkedIn"
        >
          <Ionicons name="logo-linkedin" size={16} color={colors.ink} />
        </Pressable>
        <Pressable
          onPress={() => void Linking.openURL(CREDIT_LINKS.website)}
          style={({ pressed }) => [styles.creditLink, pressed && { opacity: 0.82 }]}
          accessibilityRole="link"
          accessibilityLabel="Rifqi Tjahyono personal website"
        >
          <Ionicons name="globe-outline" size={16} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
}

export function Screen({
  children,
  padded = true,
  refreshing,
  onRefresh,
}: {
  children: ReactNode;
  padded?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, padded && styles.padded]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.ink} />
        ) : undefined
      }
    >
      {children}
      <CreditFooter />
    </ScrollView>
  );
}

export function Kicker({ children, color = colors.stamp }: { children: ReactNode; color?: string }) {
  return <Text style={[styles.kicker, { color }]}>{children}</Text>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({ children }: { children: ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

export function Card({ children, style, padded }: { children: ReactNode; style?: ViewStyle; padded?: boolean }) {
  return <View style={[styles.card, padded && styles.cardPad, style]}>{children}</View>;
}

export function CardHeader({
  kicker,
  title,
  description,
  right,
}: {
  kicker?: string;
  title?: string;
  description?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.cardHead}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {kicker ? <Text style={styles.cardKicker}>{kicker}</Text> : null}
        {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
        {description ? <Text style={styles.cardDesc}>{description}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function CardBody({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.cardBody, style]}>{children}</View>;
}

export function CardFoot({ children }: { children: ReactNode }) {
  return <View style={styles.cardFoot}>{children}</View>;
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.stat}>
      <View style={styles.accent} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

export function Button({
  label,
  tone = "stamp",
  disabled,
  style,
  ...props
}: PressableProps & { label: string; tone?: "stamp" | "ink" | "ghost" }) {
  const background =
    tone === "ghost" ? "transparent" : tone === "ink" ? colors.ink : colors.stamp;
  return (
    <Pressable
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          borderColor: colors.ink,
          borderWidth: tone === "ghost" ? 1 : 0,
          opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
        },
        typeof style === "function" ? undefined : style,
      ]}
      {...props}
    >
      <Text style={{ color: tone === "ghost" ? colors.ink : colors.paper, textAlign: "center", fontFamily: fonts.semibold }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.inactive}
      {...props}
      style={[styles.field, props.style]}
    />
  );
}

/** Masked secret input with a control beside it to reveal the typed value. Does not load stored hashes. */
export function SecretField({ style, ...props }: TextInputProps) {
  const [visible, setVisible] = useState(false);
  const label = visible ? "Hide password" : "Show password";

  return (
    <View style={styles.secretWrap}>
      <TextInput
        key={visible ? "plain" : "secret"}
        placeholderTextColor={colors.inactive}
        {...props}
        secureTextEntry={!visible}
        style={[styles.field, styles.secretField, style]}
      />
      <Pressable
        onPress={() => setVisible((value) => !value)}
        style={({ pressed }) => [styles.secretToggle, pressed && { opacity: 0.88 }]}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: visible }}
        hitSlop={4}
      >
        <Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={18} color={colors.ink} />
        <Text style={styles.secretToggleText}>{visible ? "Hide" : "Show"}</Text>
      </Pressable>
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: active ? colors.ink : colors.white, borderColor: active ? colors.ink : colors.rule },
      ]}
    >
      <Text
        numberOfLines={1}
        style={{ color: active ? colors.paper : colors.ink, maxWidth: 220, fontFamily: fonts.medium }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function StepLabel({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepBadgeText}>{n}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.stepText}>{label}</Text>
        <View style={styles.stepLine} />
      </View>
    </View>
  );
}

export function FileMark({ extension }: { extension?: string | null }) {
  const ext = (extension || "").replace(".", "").toUpperCase().slice(0, 4) || "FILE";
  return (
    <View style={styles.fileMark}>
      <Text style={styles.fileMarkText}>{ext}</Text>
    </View>
  );
}

export function PageHero({
  kicker,
  title,
  description,
  actions,
  highlights,
  steps,
  helperLabel = "Guide",
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  highlights?: string[];
  steps?: string[];
  helperLabel?: string;
}) {
  const [guideOpen, setGuideOpen] = useState(false);
  const hasGuide = Boolean(highlights?.length || steps?.length);

  return (
    <View style={styles.hero}>
      <View style={styles.heroAccent} />
      <View style={styles.heroTopRow}>
        <View style={styles.heroCopy}>
          {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
          <Text style={styles.heroTitle}>{title}</Text>
        </View>
        {hasGuide || actions ? (
          <View style={styles.heroAside}>
            {actions ? <View style={styles.heroAsideActions}>{actions}</View> : null}
            {hasGuide ? (
              <Pressable
                onPress={() => setGuideOpen(true)}
                style={({ pressed }) => [styles.heroHelperBtn, pressed && { opacity: 0.88 }]}
                accessibilityRole="button"
                accessibilityLabel={`Show ${helperLabel.toLowerCase()}`}
              >
                <Text style={styles.heroHelperBtnText}>?</Text>
                <Text style={styles.heroHelperBtnLabel}>{helperLabel}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
      {description ? <Text style={styles.heroBody}>{description}</Text> : null}

      <Modal visible={guideOpen} transparent animationType="fade" onRequestClose={() => setGuideOpen(false)}>
        <Pressable style={styles.heroModalBackdrop} onPress={() => setGuideOpen(false)}>
          <Pressable style={styles.heroModalCard} onPress={(event) => event.stopPropagation()}>
            <View style={styles.heroModalHead}>
              <Text style={styles.heroModalTitle}>{helperLabel}</Text>
              <Pressable onPress={() => setGuideOpen(false)} hitSlop={8}>
                <Text style={styles.heroModalClose}>Close</Text>
              </Pressable>
            </View>
            {highlights?.length ? (
              <>
                <Text style={styles.heroModalLabel}>Supports</Text>
                <View style={styles.heroHighlights}>
                  {highlights.map((item) => (
                    <View key={item} style={styles.heroHighlight}>
                      <Text style={styles.heroHighlightText}>{item}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
            {steps?.length ? (
              <View style={[styles.heroSteps, highlights?.length ? { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.rule } : null]}>
                {steps.map((item, index) => (
                  <View key={item} style={styles.heroStepRow}>
                    <View style={styles.heroStepDot}>
                      <Text style={styles.heroStepDotText}>{index + 1}</Text>
                    </View>
                    <Text style={styles.heroStepText}>{item}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function Section({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.section, style]}>{children}</View>;
}

export function UploadBar({
  onFiles,
  onPhotos,
  onCamera,
  disabled,
}: {
  onFiles: () => void;
  onPhotos: () => void;
  onCamera: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.uploadBar}>
      <Pressable
        disabled={disabled}
        onPress={onFiles}
        style={({ pressed }) => [styles.uploadAction, pressed && styles.uploadActionPressed]}
      >
        <Text style={styles.uploadActionLabel}>Files</Text>
        <Text style={styles.uploadActionHint}>Browse documents</Text>
      </Pressable>
      <Pressable
        disabled={disabled}
        onPress={onPhotos}
        style={({ pressed }) => [styles.uploadAction, pressed && styles.uploadActionPressed]}
      >
        <Text style={styles.uploadActionLabel}>Photos</Text>
        <Text style={styles.uploadActionHint}>Camera roll</Text>
      </Pressable>
      <Pressable
        disabled={disabled}
        onPress={onCamera}
        style={({ pressed }) => [styles.uploadAction, pressed && styles.uploadActionPressed]}
      >
        <Text style={styles.uploadActionLabel}>Camera</Text>
        <Text style={styles.uploadActionHint}>Capture now</Text>
      </Pressable>
    </View>
  );
}

export function FileRow({
  index,
  filename,
  extension,
  meta,
  trailing,
}: {
  index?: number;
  filename: string;
  extension?: string | null;
  meta?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.fileRow}>
      {index != null ? (
        <View style={styles.fileIndex}>
          <Text style={styles.fileIndexText}>{index}</Text>
        </View>
      ) : null}
      <FileMark extension={extension} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={styles.fileName}>
          {filename}
        </Text>
        {meta}
      </View>
      {trailing}
    </View>
  );
}

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "completed" || status === "ready"
      ? styles.pillForest
      : status === "failed"
        ? styles.pillStamp
        : styles.pillNeutral;
  return (
    <View style={[styles.pill, tone]}>
      <Text style={styles.pillText}>{status}</Text>
    </View>
  );
}

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { id: T; label: string }[];
}) {
  return (
    <View style={styles.segmented}>
      {options.map((option) => (
        <Pressable
          key={option.id}
          onPress={() => onChange(option.id)}
          style={[styles.segment, value === option.id && styles.segmentActive]}
        >
          <Text style={[styles.segmentText, value === option.id && styles.segmentTextActive]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Skeleton({ style }: { style?: ViewStyle }) {
  return <View style={[styles.skeleton, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

export function SkeletonHero() {
  return (
    <View style={styles.hero}>
      <Skeleton style={{ height: 12, width: 72 }} />
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10, gap: 12 }}>
        <Skeleton style={{ height: 28, flex: 1 }} />
        <Skeleton style={{ height: 36, width: 72, borderRadius: radius.md }} />
      </View>
      <Skeleton style={{ height: 14, width: "100%", marginTop: 12 }} />
    </View>
  );
}

export function SkeletonStatRow() {
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={[styles.stat, { flex: 1 }]}>
        <Skeleton style={{ height: 10, width: 56 }} />
        <Skeleton style={{ height: 24, width: 40, marginTop: 10 }} />
      </View>
      <View style={[styles.stat, { flex: 1 }]}>
        <Skeleton style={{ height: 10, width: 56 }} />
        <Skeleton style={{ height: 24, width: 40, marginTop: 10 }} />
      </View>
    </View>
  );
}

export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <Card>
      <View style={styles.cardHead}>
        <Skeleton style={{ height: 10, width: 48 }} />
        <Skeleton style={{ height: 20, width: 140, marginTop: 8 }} />
      </View>
      <CardBody style={{ paddingTop: 0, paddingHorizontal: 0 }}>
        {Array.from({ length: rows }).map((_, index) => (
          <View key={index} style={[styles.fileRow, { paddingHorizontal: 16 }]}>
            <Skeleton style={{ width: 36, height: 36, borderRadius: radius.md }} />
            <View style={{ flex: 1, gap: 8 }}>
              <Skeleton style={{ height: 14, width: "70%" }} />
              <Skeleton style={{ height: 10, width: "45%" }} />
            </View>
          </View>
        ))}
      </CardBody>
    </Card>
  );
}

export function BusyLabel({ label = "Working…" }: { label?: string }) {
  return <Text style={styles.busyLabel}>{label}</Text>;
}

function useJobCelebration(status?: string) {
  const [celebrate, setCelebrate] = useState(false);
  const previous = useRef<string | undefined>();

  useEffect(() => {
    if (status === "completed" && previous.current && previous.current !== "completed") {
      setCelebrate(true);
      const timer = setTimeout(() => setCelebrate(false), 1200);
      return () => clearTimeout(timer);
    }
    previous.current = status;
  }, [status]);

  return celebrate;
}

export function JobResultCard({
  job,
  kicker = "Job",
  title = "Result",
  description,
  right,
  children,
}: {
  job: { status: string; error_message?: string | null };
  kicker?: string;
  title?: string;
  description?: string;
  right?: ReactNode;
  children?: ReactNode;
}) {
  const celebrate = useJobCelebration(job.status);
  const completed = job.status === "completed";

  return (
    <Card style={celebrate ? styles.jobCelebrate : completed ? styles.jobComplete : undefined}>
      <CardHeader
        kicker={kicker}
        title={title}
        description={description || (job.status === "failed" ? job.error_message || "Job failed" : completed ? "Ready to open" : `Status: ${job.status}`)}
        right={right ?? <StatusPill status={job.status} />}
      />
      {children ? <CardBody>{children}</CardBody> : null}
    </Card>
  );
}

export function ActionTile({
  title,
  body,
  onPress,
}: {
  title: string;
  body: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.actionTile, { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <View style={styles.accent} />
      <View style={styles.actionMark}>
        <Text style={styles.actionMarkText}>{title.slice(0, 1)}</Text>
      </View>
      <Text style={styles.actionTitle}>{title}</Text>
      <Text style={styles.actionBody}>{body}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { flexGrow: 1, paddingBottom: 20 },
  padded: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 20 },
  creditFooter: {
    marginTop: "auto",
    paddingTop: 22,
    paddingBottom: 8,
    alignItems: "center",
    gap: 10,
  },
  creditText: {
    textAlign: "center",
    fontSize: 12,
    lineHeight: 17,
    color: colors.inactive,
    fontFamily: fonts.regular,
    maxWidth: 280,
  },
  creditLinks: { flexDirection: "row", alignItems: "center", gap: 8 },
  creditLink: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 12,
    overflow: "hidden",
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  heroAccent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: colors.stamp,
  },
  heroTitle: {
    marginTop: 2,
    fontSize: 20,
    fontFamily: fonts.bold,
    color: colors.ink,
    lineHeight: 24,
    letterSpacing: -0.4,
  },
  heroBody: {
    marginTop: 6,
    color: colors.muted,
    lineHeight: 18,
    fontSize: 13,
    fontFamily: fonts.regular,
  },
  heroTopRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  heroCopy: { flex: 1, minWidth: 0 },
  heroAside: { flexShrink: 0, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: 6, maxWidth: "48%" },
  heroAsideActions: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" },
  heroHelperBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexShrink: 0,
  },
  heroHelperBtnText: { fontFamily: fonts.bold, fontSize: 13, color: colors.stamp, lineHeight: 15 },
  heroHelperBtnLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.ink },
  heroModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(26, 23, 20, 0.4)",
    justifyContent: "flex-end",
    padding: 12,
  },
  heroModalCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.rule,
    padding: 16,
    maxHeight: "78%",
    marginBottom: 8,
  },
  heroModalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  heroModalTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  heroModalClose: { fontFamily: fonts.semibold, fontSize: 14, color: colors.stamp },
  heroModalLabel: {
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.inactive,
    fontFamily: fonts.semibold,
    marginBottom: 8,
  },
  heroHighlights: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  heroHighlight: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.paper,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroHighlightText: { fontSize: 11, fontFamily: fonts.semibold, color: colors.muted, letterSpacing: 0.2 },
  heroSteps: { marginTop: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.rule, paddingTop: 12 },
  heroStepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroStepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  heroStepDotText: { color: colors.paper, fontSize: 10, fontFamily: fonts.bold },
  heroStepText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.muted, fontFamily: fonts.regular },
  section: { marginTop: 16 },
  uploadBar: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  uploadAction: {
    flexGrow: 1,
    flexBasis: "30%",
    minWidth: 96,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  uploadActionPressed: { backgroundColor: colors.paper, borderColor: colors.stamp },
  uploadActionLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  uploadActionHint: { marginTop: 4, fontFamily: fonts.regular, fontSize: 12, color: colors.inactive },
  fileRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  fileIndex: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.rule,
    marginTop: 2,
  },
  fileIndexText: { fontFamily: fonts.bold, fontSize: 11, color: colors.inactive },
  fileName: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink, lineHeight: 19 },
  pill: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1 },
  pillForest: { backgroundColor: "rgba(31,77,58,0.1)", borderColor: "rgba(31,77,58,0.15)" },
  pillStamp: { backgroundColor: "rgba(155,44,44,0.1)", borderColor: "rgba(155,44,44,0.15)" },
  pillNeutral: { backgroundColor: colors.paper, borderColor: colors.rule },
  pillText: { fontSize: 10, fontFamily: fonts.semibold, letterSpacing: 0.6, textTransform: "uppercase", color: colors.ink },
  segmented: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radius.lg,
    padding: 4,
  },
  segment: { flexGrow: 1, flexBasis: "30%", minWidth: 88, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 10, alignItems: "center" },
  segmentActive: { backgroundColor: colors.ink },
  segmentText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.muted },
  segmentTextActive: { color: colors.paper },
  stepLine: { marginTop: 8, height: 1, width: 96, backgroundColor: colors.rule },
  kicker: { letterSpacing: 1.4, fontSize: 11, textTransform: "uppercase", fontFamily: fonts.semibold },
  title: { fontSize: 24, fontFamily: fonts.bold, marginTop: 4, color: colors.ink, lineHeight: 30, letterSpacing: -0.5 },
  body: { marginTop: 6, color: colors.muted, lineHeight: 21, fontSize: 14, fontFamily: fonts.regular },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radius.lg,
    overflow: "hidden",
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  cardPad: { padding: 14 },
  cardHead: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
    backgroundColor: colors.paper,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  cardKicker: {
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.stamp,
    fontFamily: fonts.semibold,
  },
  cardTitle: {
    marginTop: 4,
    fontSize: 18,
    fontFamily: fonts.bold,
    color: colors.ink,
    letterSpacing: -0.3,
  },
  cardDesc: { marginTop: 4, fontSize: 13, lineHeight: 18, color: colors.muted, fontFamily: fonts.regular },
  cardBody: { padding: 14 },
  cardFoot: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.rule,
    backgroundColor: colors.paper,
  },
  accent: { position: "absolute", top: 0, left: 0, right: 0, height: 3, backgroundColor: colors.stamp },
  stat: {
    flex: 1,
    minWidth: "47%",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.rule,
    padding: 12,
    paddingTop: 14,
    borderRadius: radius.lg,
    overflow: "hidden",
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 1,
  },
  statLabel: { fontSize: 10, color: colors.inactive, textTransform: "uppercase", letterSpacing: 1, fontFamily: fonts.semibold },
  statValue: { fontSize: 22, fontFamily: fonts.bold, marginTop: 6, color: colors.ink, letterSpacing: -0.4 },
  button: { paddingVertical: 13, paddingHorizontal: 14, borderRadius: radius.md, minHeight: 46, justifyContent: "center" },
  field: {
    marginTop: 8,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.rule,
    padding: 12,
    fontSize: 16,
    color: colors.ink,
    borderRadius: radius.md,
    fontFamily: fonts.regular,
  },
  secretWrap: { marginTop: 8, flexDirection: "row", alignItems: "stretch", gap: 8 },
  secretField: { flex: 1, marginTop: 0 },
  secretToggle: {
    minWidth: 64,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  secretToggleText: { fontSize: 10, fontFamily: fonts.semibold, color: colors.ink, letterSpacing: 0.4 },
  chip: { borderWidth: 1, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.md },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 18 },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBadgeText: { color: colors.paper, fontSize: 11, fontFamily: fonts.bold },
  stepText: {
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.inactive,
    fontFamily: fonts.semibold,
  },
  fileMark: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.rule,
    alignItems: "center",
    justifyContent: "center",
  },
  fileMarkText: { fontSize: 9, letterSpacing: 0.4, color: colors.muted, fontFamily: fonts.bold },
  actionTile: {
    flex: 1,
    minWidth: "47%",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radius.lg,
    padding: 14,
    paddingTop: 16,
    overflow: "hidden",
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  actionMark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  actionMarkText: { fontFamily: fonts.bold, fontSize: 12, color: colors.stamp },
  actionTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink, letterSpacing: -0.3 },
  actionBody: { marginTop: 4, color: colors.muted, fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  skeleton: { backgroundColor: colors.rule, borderRadius: radius.md, opacity: 0.72 },
  busyLabel: { marginTop: 10, color: colors.muted, fontFamily: fonts.medium, fontSize: 14 },
  jobCelebrate: { borderColor: colors.forest, transform: [{ scale: 1.01 }] },
  jobComplete: { borderColor: "rgba(31,77,58,0.35)" },
});
