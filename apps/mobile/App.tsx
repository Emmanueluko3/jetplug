import "./src/i18n";
import React, { useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { ApolloProvider } from "@apollo/client/react";
import { BookingScreen } from "./src/screens/BookingScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { PricingScreen } from "./src/screens/PricingScreen";
import { AppTab, TabBar } from "./src/components/TabBar";
import { apolloClient } from "./src/services/apolloClient";

const screens: Record<AppTab, React.ComponentType> = {
  home: HomeScreen,
  booking: BookingScreen,
  pricing: PricingScreen
};

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const Screen = screens[activeTab];

  return (
    <ApolloProvider client={apolloClient}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Screen />
        <TabBar activeTab={activeTab} onChange={setActiveTab} />
      </SafeAreaProvider>
    </ApolloProvider>
  );
}
