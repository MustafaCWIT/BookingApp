import { useRouter } from "expo-router";
import { useEffect } from "react";
import LoginScreen from "./(auth)/login";
import { useAuth } from "../contexts/AuthContext";

export default function Index() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated) {
      router.replace("/(tabs)/home");
    }
  }, [isAuthenticated]);

  return <LoginScreen />;
}
