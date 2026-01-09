import { useRouter } from "expo-router";
import { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import LoginScreen from "./(auth)/login";
import { useAuth } from "../contexts/AuthContext";

export default function Index() {
  const router = useRouter();
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      if (isAdmin) {
        router.replace("/(admin)/dashboard");
      } else {
        router.replace("/(tabs)/home");
      }
    }
  }, [isAuthenticated, isAdmin, isLoading]);

  // Show loading spinner while checking auth state
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  // Only show login screen if not authenticated
  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  // Return null while redirecting
  return null;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
  },
});
