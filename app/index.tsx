import { useRouter } from "expo-router";
import { useEffect } from "react";
import LoginScreen from "./(auth)/login";

export default function Index() {
  const router = useRouter();

  const handleLogin = (salesmanId: string) => {
    console.log("=== LOGIN HANDLER CALLED ===");
    console.log("Salesman ID:", salesmanId);
    
    // Redirect to home screen after successful login
    console.log("Attempting navigation to /(tabs)/home");
    
    // Use push to navigate to home screen
    router.push("/(tabs)/home");
    console.log("Navigation command executed");
  };

  return <LoginScreen onLogin={handleLogin} />;
}
