import { Stack } from "expo-router";
import { AuthProvider } from "../contexts/AuthContext";
import { OrdersProvider } from "../contexts/OrdersContext";
import { CartProvider } from "../contexts/CartContext";
import { StoresProvider } from "../contexts/StoresContext";
import { ProductsProvider } from "../contexts/ProductsContext";

export default function RootLayout() {
  return (
    <AuthProvider>
      <StoresProvider>
        <ProductsProvider>
          <OrdersProvider>
            <CartProvider>
              <Stack screenOptions={{ headerShown: false }} />
            </CartProvider>
          </OrdersProvider>
        </ProductsProvider>
      </StoresProvider>
    </AuthProvider>
  );
}
