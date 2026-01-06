import { useRouter } from "expo-router";
import { useEffect } from "react";
import LoginScreen from "./(auth)/login";
import { useAuth } from "../contexts/AuthContext";

export default function Index() {
  const router = useRouter();
  const { isAuthenticated, isAdmin } = useAuth();

  useEffect(() => {
    if (isAuthenticated) {
      if (isAdmin) {
        router.replace("/(admin)/dashboard");
      } else {
        router.replace("/(tabs)/home");
      }
    }
  }, [isAuthenticated, isAdmin]);

  return <LoginScreen />;
}
