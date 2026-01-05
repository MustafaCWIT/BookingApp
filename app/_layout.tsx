import { Stack } from "expo-router";
import { AuthProvider } from "../contexts/AuthContext";
import { OrdersProvider } from "../contexts/OrdersContext";
import { CartProvider } from "../contexts/CartContext";
import { StoresProvider } from "../contexts/StoresContext";

export default function RootLayout() {
  return (
    <AuthProvider>
      <StoresProvider>
        <OrdersProvider>
          <CartProvider>
            <Stack screenOptions={{ headerShown: false }} />
          </CartProvider>
        </OrdersProvider>
      </StoresProvider>
    </AuthProvider>
  );
}
