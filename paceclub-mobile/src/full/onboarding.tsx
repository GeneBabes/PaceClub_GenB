import { Pressable, StyleSheet, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { Screen } from "../components/ActivityUI";
import { Brand, colors, useTheme } from "../components/theme";
import { useAccountData } from "./Context";
import { checked, db, useAction } from "./data";
import {
  CLANS,
  GOALS,
  QUESTIONS,
  TOUR,
  readProgress,
  recommendations,
  transition,
  STORAGE_KEY,
  type Action,
} from "./onboarding-rules";
import { Button, Card, Feedback, Frame, P, ui } from "./ui";
export function Onboarding() {
  const { primary, accent } = useTheme();
  const q = useAccountData(),
    a = useAction();
  if (!q.data)
    return (
      <Frame title="Your first steps">
        <Feedback state={q} />
      </Frame>
    );
  const { profile, onboarding } = q.data,
    p = readProgress(onboarding.answers, profile.clan_id);
  const send = (action: Action) =>
    void a.run(async () => {
      const result = transition(p, action);
      if (result.clanId)
        checked(
          await db
            .from("profiles")
            .update({ clan_id: result.clanId })
            .eq("id", profile.id)
            .select("id")
            .single(),
        );
      checked(
        await db
          .from("onboarding_answers")
          .update({
            answers: { ...onboarding.answers, [STORAGE_KEY]: result.progress },
            ...(result.complete
              ? { tutorial_completed_at: new Date().toISOString() }
              : {}),
          })
          .eq("user_id", profile.id)
          .select("user_id")
          .single(),
      );
      q.reload();
      if (result.complete)
        router.replace({
          pathname: "/hub/[section]",
          params: { section: "home" },
        });
    }, "Progress saved.");
  const suggested = recommendations(p.responses).winners;
  const stage = p.step === "tutorial" ? 2 : p.step === "result" ? 1 : 0;
  const clan = CLANS.find(c => c.id === p.selectedClanId);
  const [eyebrow, title] = p.step === "goal"
    ? ["A LITTLE ABOUT YOU", "What brings you here?"]
    : p.step === "quiz"
      ? [`QUESTION ${p.questionIndex + 1} OF ${QUESTIONS.length}`, QUESTIONS[p.questionIndex].title]
      : p.step === "result"
        ? ["YOUR PREFERENCE MATCH", "Find your people."]
        : [`WELCOME TO ${clan?.name.toUpperCase() ?? "PACECLUB"} · ${p.tutorialIndex + 1} OF ${TOUR.length}`, TOUR[p.tutorialIndex].title];
  return (
    <Screen full key={p.step + p.questionIndex + "-" + p.tutorialIndex}>
      <View style={ui.between}>
        <Brand />
        <Link href="/account" style={[ui.link, { color: accent }]}>Account</Link>
      </View>
      <View style={ui.row}>
        {["Your preferences", "Your clan", "Quick tour"].map((label, i) => (
          <View key={label} style={styles.step}>
            <View style={[styles.track, i <= stage && { backgroundColor: primary }]} />
            <Text style={[ui.caption, i <= stage && { color: accent }]}>
              {i < stage ? "✓" : i + 1} {label}
            </Text>
          </View>
        ))}
      </View>
      <Feedback state={a} />
      <Card>
        <Text style={[ui.eyebrow, { color: accent }]}>{eyebrow}</Text>
        <Text style={ui.title} accessibilityRole="header">{title}</Text>
        {p.step === "goal" ? (
          <>
            <P>Choose the goal that matters most to you right now.</P>
            {GOALS.map(g => (
              <Pressable key={g.id} accessibilityRole="button" disabled={a.busy}
                style={({ pressed }) => [styles.option, g.id === p.goal && { borderColor: primary },
                  a.busy && ui.disabled, pressed && ui.pressed]}
                onPress={() => send({ type: "goal", goal: g.id })}>
                <Text style={ui.label}>{g.title}</Text>
                <Text style={ui.caption}>{g.detail}</Text>
              </Pressable>
            ))}
          </>
        ) : p.step === "quiz" ? (
          <>
            <View style={styles.track}>
              <View style={[styles.track, { backgroundColor: primary, width: `${100 * (p.questionIndex + 1) / QUESTIONS.length}%` }]} />
            </View>
            <P>Choose what feels most like you. These preferences help you find a clan.</P>
            {QUESTIONS[p.questionIndex].options.map((o) => (
              <Button
                key={o.clan}
                secondary
                disabled={a.busy}
                onPress={() =>
                  send({
                    type: "answer",
                    questionId: QUESTIONS[p.questionIndex].id,
                    clanId: o.clan,
                  })
                }
              >
                {o.text}
              </Button>
            ))}
            <Button
              secondary
              disabled={a.busy}
              onPress={() => send({ type: "back" })}
            >
              Back
            </Button>
          </>
        ) : p.step === "result" ? (
          <>
            <P>
              Suggested:{" "}
              {suggested.map((id) => CLANS.find((c) => c.id === id)?.name)
                .join(" or ")}
              . Choose any clan you feel comfortable with.
            </P>
            {CLANS.map((c) => (
              <View key={c.id} style={styles.option}>
                <P>{c.description}</P>
                <Button
                  disabled={a.busy}
                  secondary={!suggested.includes(c.id)}
                  onPress={() => send({ type: "confirm", clanId: c.id })}
                >
                  Choose {c.name}
                </Button>
              </View>
            ))}
            <Button
              secondary
              disabled={a.busy}
              onPress={() => send({ type: "review" })}
            >
              Review answers
            </Button>
          </>
        ) : (
          <>
            <P>{TOUR[p.tutorialIndex].text}</P>
            <P note>
              {p.tutorialIndex === 2
                ? "On Home, choose Walk, Run or Ride and tap Start. Review your route before submitting it."
                : TOUR[p.tutorialIndex].note}
            </P>
            {p.tutorialIndex > 0 && (
              <Button
                secondary
                disabled={a.busy}
                onPress={() => send({ type: "back" })}
              >
                Back
              </Button>
            )}
            <Button
              disabled={a.busy}
              onPress={() =>
                send({
                  type: p.tutorialIndex === TOUR.length - 1 ? "finish" : "next",
                })
              }
            >
              {p.tutorialIndex === TOUR.length - 1 ? "Let’s begin" : "Next"}
            </Button>
          </>
        )}
        <Text style={ui.caption}>{a.busy ? "Saving your progress…" : "Your progress saves each time you continue."}</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: { flex: 1, gap: 6, alignSelf: "flex-start" },
  track: { backgroundColor: colors.border, height: 5, borderRadius: 5 },
  option: {
    padding: 14, gap: 6, borderWidth: 1, borderColor: colors.fieldBorder,
    borderRadius: 14, backgroundColor: colors.field,
  },
});
