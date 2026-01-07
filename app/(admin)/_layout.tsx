import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AdminProvider } from "../../contexts/AdminContext";

export default function AdminLayout() {
  return (
    <AdminProvider>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: "#d32f2f",
          tabBarInactiveTintColor: "#666",
          tabBarShowLabel: true,
          tabBarStyle: {
            backgroundColor: "#fff",
            borderTopWidth: 1,
            borderTopColor: "#e8ecf4",
            height: Platform.OS === 'android' ? 60 : 75,
            paddingBottom: Platform.OS === 'android' ? 8 : 22,
            paddingTop: 8,
            paddingHorizontal: 4,
          },
          tabBarLabelStyle: {
            fontSize: 5.8,
            fontWeight: "500",
            marginBottom: Platform.OS === 'ios' ? -5 : 0,
          },
          tabBarItemStyle: {
            padding: 0,
            flex: 1,
          },
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="dashboard"
          options={{
            title: "Dashboard",
            tabBarIcon: ({ color }) => (
              <Ionicons name="stats-chart" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="salesmen"
          options={{
            title: "Salesmen",
            tabBarIcon: ({ color }) => (
              <Ionicons name="people" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="distributions"
          options={{
            title: "Distributions",
            tabBarIcon: ({ color }) => (
              <Ionicons name="business" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="orders"
          options={{
            title: "Orders",
            tabBarIcon: ({ color }) => (
              <Ionicons name="receipt" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="stores"
          options={{
            title: "Stores",
            tabBarIcon: ({ color }) => (
              <Ionicons name="storefront" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="products"
          options={{
            title: "Products",
            tabBarIcon: ({ color }) => (
              <Ionicons name="cube" size={24} color={color} />
            ),
          }}
        />
      </Tabs>
    </AdminProvider>
  );
}
