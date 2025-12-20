import { Stack } from "expo-router";
import { AuthProvider } from "../contexts/AuthContext";
import { OrdersProvider } from "../contexts/OrdersContext";
import { CartProvider } from "../contexts/CartContext";

export default function RootLayout() {
  return (
    <AuthProvider>
      <OrdersProvider>
        <CartProvider>
          <Stack screenOptions={{ headerShown: false }} />
        </CartProvider>
      </OrdersProvider>
    </AuthProvider>
  );
}
