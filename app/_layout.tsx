import { Stack } from "expo-router";
import { AuthProvider } from "../contexts/AuthContext";
import { OrdersProvider } from "../contexts/OrdersContext";
import { CartProvider } from "../contexts/CartContext";
import { StoresProvider } from "../contexts/StoresContext";
import { ProductsProvider } from "../contexts/ProductsContext";
import { DistributionsProvider } from "../contexts/DistributionsContext";
import { AdminProvider } from "../contexts/AdminContext";

import { NetworkProvider } from "../contexts/NetworkContext";

export default function RootLayout() {
  return (
    <NetworkProvider>
      <AuthProvider>
        <AdminProvider>
          <DistributionsProvider>
            <StoresProvider>
              <ProductsProvider>
                <OrdersProvider>
                  <CartProvider>
                    <Stack screenOptions={{ headerShown: false }} />
                  </CartProvider>
                </OrdersProvider>
              </ProductsProvider>
            </StoresProvider>
          </DistributionsProvider>
        </AdminProvider>
      </AuthProvider>
    </NetworkProvider>
  );
}
