import React, { createContext, useContext, useState, ReactNode } from 'react';

export type OrderStatus = 'draft' | 'pending' | 'approved';

export interface OrderItem {
  productName: string;
  productCode: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  storeName: string;
  storeAddress: string;
  items: OrderItem[];
  totalAmount: number;
  date: string;
  time: string;
  status: OrderStatus;
}

interface OrdersContextType {
  orders: Order[];
  addOrder: (order: Omit<Order, 'id' | 'date' | 'time'>) => void;
  updateOrder: (id: string, updates: Partial<Order>) => void;
  deleteOrder: (id: string) => void;
  getOrdersByStatus: (status: OrderStatus | 'all') => Order[];
  getOrderStats: () => {
    draft: number;
    pending: number;
    approved: number;
    total: number;
  };
}

const OrdersContext = createContext<OrdersContextType | undefined>(undefined);

export const OrdersProvider = ({ children }: { children: ReactNode }) => {
  const [orders, setOrders] = useState<Order[]>([]);

  const addOrder = (orderData: Omit<Order, 'id' | 'date' | 'time'>) => {
    const newOrder: Order = {
      ...orderData,
      id: Date.now().toString(),
      date: new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
      }),
      time: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    };
    setOrders((prev) => [...prev, newOrder]);
  };

  const updateOrder = (id: string, updates: Partial<Order>) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id === id) {
          // Ensure items array is properly replaced, not merged
          const updatedOrder = { ...order, ...updates };
          if (updates.items) {
            updatedOrder.items = [...updates.items]; // Create new array reference
          }
          return updatedOrder;
        }
        return order;
      })
    );
  };

  const deleteOrder = (id: string) => {
    setOrders((prev) => prev.filter((order) => order.id !== id));
  };

  const getOrdersByStatus = (status: OrderStatus | 'all'): Order[] => {
    if (status === 'all') return orders;
    return orders.filter((order) => order.status === status);
  };

  const getOrderStats = () => {
    return {
      draft: orders.filter((o) => o.status === 'draft').length,
      pending: orders.filter((o) => o.status === 'pending').length,
      approved: orders.filter((o) => o.status === 'approved').length,
      total: orders.reduce((sum, o) => sum + o.totalAmount, 0),
    };
  };

  return (
    <OrdersContext.Provider
      value={{
        orders,
        addOrder,
        updateOrder,
        deleteOrder,
        getOrdersByStatus,
        getOrderStats,
      }}
    >
      {children}
    </OrdersContext.Provider>
  );
};

export const useOrders = () => {
  const context = useContext(OrdersContext);
  if (context === undefined) {
    throw new Error('useOrders must be used within an OrdersProvider');
  }
  return context;
};

