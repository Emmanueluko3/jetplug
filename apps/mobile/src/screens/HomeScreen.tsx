import { FontAwesome5 } from "@expo/vector-icons";
import { brand, colors } from "@jetplug/ui";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../components/Screen";
import { useTranslation } from "react-i18next";

export function HomeScreen() {
  const { t } = useTranslation();

  const features = [
    ["plug", t("CONVENIENT EV CHARGING"), t("Charge your electric vehicle anytime, anywhere with our on-demand service.")],
    ["calendar-alt", t("USER-FRIENDLY SCHEDULING"), t("Easily schedule and manage your charging sessions with our intuitive web and mobile planner.")],
    ["bolt", t("LEVEL 3 CHARGING - 80KW (MAX 220A)"), t("Get a fast charge for your vehicle with our high-speed mobile charging service.")],
    ["headset", t("24/7 CUSTOMER SUPPORT"), t("Our customer support team is available to assist you with any questions.")]
  ];

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.brand}>{brand.name}</Text>
        <Text style={styles.title}>{t("Free Your EV. Mobile Charging.")}</Text>
        <Text style={styles.copy}>
          {t("Say goodbye to the hassles of EV charging with JetPlug. Whether you're at the office or at home, we'll come to you, providing a stress-free charging experience.")}
        </Text>
      </View>
      <View style={styles.grid}>
        {features.map(([icon, title, text]) => (
          <View key={title} style={styles.card}>
            <FontAwesome5 name={icon as any} size={26} color={colors.primary} />
            <Text style={styles.cardTitle}>{title}</Text>
            <Text style={styles.cardText}>{text}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.backgroundDark, // Deep Charcoal (#0F172A)
    paddingHorizontal: 24,
    paddingVertical: 56
  },
  brand: {
    color: colors.primary, // Electric Teal (#00D285)
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 16
  },
  title: {
    color: colors.textLight, // Crisp Off-White (#F8FAFC)
    fontSize: 34,
    fontWeight: "800",
    lineHeight: 40
  },
  copy: {
    color: "#94A3B8",
    fontSize: 16,
    lineHeight: 24,
    marginTop: 16
  },
  grid: {
    padding: 16,
    gap: 16,
    backgroundColor: colors.backgroundDark
  },
  card: {
    alignItems: "center",
    backgroundColor: colors.surfaceDark, // #1E293B
    borderColor: colors.borderDark, // #334155
    borderRadius: 12,
    borderWidth: 1,
    padding: 24
  },
  cardTitle: {
    color: colors.textLight, // #F8FAFC
    fontSize: 16,
    fontWeight: "800",
    marginTop: 16,
    textAlign: "center"
  },
  cardText: {
    color: "#94A3B8",
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    marginTop: 8,
    textAlign: "center"
  }
});
