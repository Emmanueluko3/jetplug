import { colors } from "@jetplug/ui";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../components/Screen";
import { useTranslation } from "react-i18next";

export function PricingScreen() {
  const { t } = useTranslation();
  
  const plans = [
    [t("VISITOR"), t("Electric vehicle owners seeking a quick charging solution")],
    [t("Membership"), t("Electric vehicle owners seeking a recurring charging solution")],
    [t("Tailored Plan"), t("Hotels, event centers, fleets, dealerships, businesses, events, etc.")]
  ];

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t("Choose the plan that fits your charging needs")}</Text>
      </View>
      <View style={styles.list}>
        {plans.map(([name, description]) => (
          <View key={name} style={styles.card}>
            <Text style={styles.plan}>{name}</Text>
            <Text style={styles.description}>{description}</Text>
            <Text style={styles.link}>{t("JOIN US")}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primary, // Electric Teal (#00D285)
    padding: 24,
    paddingVertical: 44
  },
  title: {
    color: colors.backgroundDark, // Deep Charcoal (#0F172A) for strong contrast
    fontSize: 28,
    fontWeight: "800",
    lineHeight: 34
  },
  list: {
    padding: 16,
    gap: 16,
    backgroundColor: colors.backgroundDark // Deep Charcoal (#0F172A)
  },
  card: {
    backgroundColor: colors.surfaceDark, // #1E293B
    borderColor: colors.borderDark, // #334155
    borderRadius: 12,
    borderWidth: 1,
    padding: 22
  },
  plan: {
    color: colors.textLight, // #F8FAFC
    fontSize: 20,
    fontWeight: "800"
  },
  description: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10
  },
  link: {
    color: colors.primary, // Electric Teal (#00D285)
    fontSize: 14,
    fontWeight: "800",
    marginTop: 18
  }
});
