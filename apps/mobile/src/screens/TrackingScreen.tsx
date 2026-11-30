import { Ionicons } from "@expo/vector-icons";
import { colors } from "@jetplug/ui";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Screen } from "../components/Screen";
import { useTranslation } from "react-i18next";
import Map from "../components/Map";
import { io } from "socket.io-client";

interface TrackingScreenProps {
  route: {
    params: {
      booking: any;
      driverId?: string;
    };
  };
  navigation: any;
}

export function TrackingScreen({ route, navigation }: TrackingScreenProps) {
  const { t } = useTranslation();
  const { booking, driverId } = route.params;

  const [driverLocation, setDriverLocation] = useState<{
    latitude: number;
    longitude: number;
  }>({
    latitude: booking?.lat || 45.5017,
    longitude: booking?.lng || -73.5673,
  });

  const [status, setStatus] = useState<string>(booking?.status || "PENDING");
  const [eta, setEta] = useState<string>("15 mins");

  useEffect(() => {
    const socket = io("http://localhost:4000");

    socket.on(`driverLocation:${driverId}`, (location: any) => {
      setDriverLocation({
        latitude: location.latitude,
        longitude: location.longitude,
      });
    });

    socket.on(`bookingStatus:${booking?.id}`, (data: any) => {
      setStatus(data.status);
    });

    return () => {
      socket.disconnect();
    };
  }, [booking?.id, driverId]);

  return (
    <Screen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="close" size={28} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("Live Tracking")}</Text>
        <View style={{ width: 28 }} />
      </View>

      <Map 
        initialRegion={{
          ...driverLocation,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
        markers={[
          { 
            id: 'driver', 
            coordinate: driverLocation, 
            title: t("Your Charger"),
            pinColor: colors.primary 
          }
        ]}
      />

      <View style={styles.bottomCard}>
        <View style={styles.statusRow}>
          <View>
            <Text style={styles.statusLabel}>{t("Current Status")}</Text>
            <Text style={styles.statusValue}>{status.replace('_', ' ')}</Text>
          </View>
          <View style={styles.etaBadge}>
            <Text style={styles.etaText}>{eta}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.driverInfo}>
          <View style={styles.avatarPlaceholder}>
            <Ionicons name="person" size={24} color="#FFFFFF" />
          </View>
          <View style={styles.driverDetails}>
            <Text style={styles.driverName}>
              {booking?.driver ? `${booking.driver.firstName} ${booking.driver.lastName}` : t("Awaiting Driver")}
            </Text>
            <Text style={styles.truckInfo}>{t("Charging Truck")}</Text>
          </View>
          <TouchableOpacity style={styles.callButton}>
            <Ionicons name="call" size={20} color={colors.backgroundDark} />
          </TouchableOpacity>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundDark,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: colors.backgroundDark, // Deep Charcoal (#0F172A)
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDark,
    zIndex: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textLight, // Crisp Off-White (#F8FAFC)
  },
  bottomCard: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surfaceDark, // Deep Charcoal surface (#1E293B)
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  statusLabel: {
    fontSize: 14,
    color: "#94A3B8",
    marginBottom: 4,
  },
  statusValue: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.primary, // Electric Teal (#00D285)
  },
  etaBadge: {
    backgroundColor: "rgba(245, 158, 11, 0.15)", // Warm Amber tint
    borderColor: colors.alert, // Warm Amber (#F59E0B)
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  etaText: {
    color: colors.alert, // Warm Amber (#F59E0B) for Charger en route / ETA
    fontWeight: "800",
    fontSize: 16,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderDark,
    marginBottom: 20,
  },
  driverInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.borderDark,
    alignItems: "center",
    justifyContent: "center",
  },
  driverDetails: {
    flex: 1,
    marginLeft: 16,
  },
  driverName: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textLight,
  },
  truckInfo: {
    fontSize: 14,
    color: "#94A3B8",
    marginTop: 2,
  },
  callButton: {
    backgroundColor: colors.primary, // Electric Teal (#00D285)
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
