import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useDistributions } from './DistributionsContext';

export type OrderStatus = 'draft' | 'pending' | 'approved' | 'rejected';

export interface OrderItem {
  id?: string;
  productName: string;
  productCode: string;
  price: number;
  quantity: number;
  lineTotal: number;
  productId?: string; // Add productId for database linkage
  intProductId?: number;
}

export interface Order {
  id: string;
  storeId?: string; // Add storeId for database linkage
  storeName: string;
  storeAddress: string;
  items: OrderItem[];
  totalAmount: number;
  date: string;
  time: string;
  status: OrderStatus;
  exported: boolean; // Track if order has been exported
  locationVerified: boolean; // Track if order was placed at store location
  distributionId?: string; // Distribution ID for the order
  customerTypeId?: number | null;
  obId?: number | null;
  smId?: number | null;
  createdAt: string;
}

interface OrdersContextType {
  orders: Order[];
  loading: boolean;
  refreshOrders: () => Promise<void>;
  addOrder: (order: Omit<Order, 'id' | 'date' | 'time' | 'exported' | 'locationVerified'> & { locationVerified: boolean }) => Promise<void>;
  updateOrder: (id: string, updates: Partial<Order>) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  deleteOrders: (ids: string[]) => Promise<void>;
  getOrdersByStatus: (status: OrderStatus | 'all') => Order[];
  getOrderStats: () => {
    draft: number;
    pending: number;
    approved: number;
    rejected: number;
    total: number;
  };
  getUnexportedOrders: () => Order[];
  markOrdersAsExported: (orderIds: string[]) => Promise<void>;
}

const OrdersContext = createContext<OrdersContextType | undefined>(undefined);

export const OrdersProvider = ({ children }: { children: ReactNode }) => {
  const { userId } = useAuth();
  const { selectedDistribution } = useDistributions();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch orders when userId changes
  useEffect(() => {
    if (userId) {
      fetchOrders();
    } else {
      setOrders([]);
    }
  }, [userId]);

  const fetchOrders = async () => {
    if (!userId) return;

    try {
      setLoading(true);
      // Fetch orders and their items
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          *,
          stores (
            customer_type_id,
            ob_id,
            sm_id
          ),
          order_items (
            *,
            products (name, product_code, price, product_id)
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        return;
      }

      if (data) {
        const mappedOrders: Order[] = data.map((order: any) => ({
          id: order.id,
          storeId: order.store_id,
          storeName: order.store_name,
          storeAddress: order.store_address,
          totalAmount: order.total_amount,
          status: order.status,
          exported: order.exported || false,
          locationVerified: order.location_verified ?? true, // Default to true for existing orders
          date: new Date(order.created_at).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
          }),
          time: new Date(order.created_at).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }),
          createdAt: order.created_at,
          items: order.order_items.map((item: any) => ({
            id: item.id,
            productId: item.product_id,
            intProductId: item.products?.product_id, // Map integer product_id
            productName: item.product_name || item.products?.name,
            productCode: item.product_code || item.products?.product_code,
            price: item.price,
            quantity: item.quantity,
            lineTotal: item.line_total,
          })),
          distributionId: order.distribution_id,
          customerTypeId: order.stores?.customer_type_id,
          obId: order.stores?.ob_id,
          smId: order.stores?.sm_id,
        }));
        setOrders(mappedOrders);
      }
    } catch (error) {
      // Silent catch
    } finally {
      setLoading(false);
    }
  };

  const addOrder = async (orderData: Omit<Order, 'id' | 'date' | 'time' | 'exported'> & { locationVerified: boolean }) => {
    if (!userId) {
      return;
    }

    try {
      setLoading(true);

      // 1. Insert Order
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert([
          {
            user_id: userId,
            store_id: orderData.storeId,
            store_name: orderData.storeName,
            store_address: orderData.storeAddress,
            total_amount: orderData.totalAmount,
            status: orderData.status,
            location_verified: orderData.locationVerified,
            distribution_id: selectedDistribution?.id || null, // Store the distribution ID
            order_number: `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`, // Generate a unique order number
          },
        ])
        .select()
        .single();

      if (orderError) {
        throw orderError;
      }

      // 2. Insert Order Items
      if (order && orderData.items.length > 0) {
        const itemsToInsert = orderData.items.map((item) => ({
          order_id: order.id,
          product_id: item.productId,
          product_code: item.productCode,
          product_name: item.productName,
          price: item.price,
          quantity: item.quantity,
          line_total: item.lineTotal,
        }));

        const { error: itemsError } = await supabase
          .from('order_items')
          .insert(itemsToInsert);

        if (itemsError) {
          throw itemsError;
        }
      }

      // Refresh orders
      await fetchOrders();
    } catch (error) {
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const updateOrder = async (id: string, updates: Partial<Order>) => {
    try {
      setLoading(true);

      // Map frontend fields to database fields
      const dbUpdates: any = {};
      if (updates.status) dbUpdates.status = updates.status;
      if (updates.totalAmount) dbUpdates.total_amount = updates.totalAmount;
      // Add other fields as needed

      const { error } = await supabase
        .from('orders')
        .update(dbUpdates)
        .eq('id', id);

      if (error) {
        throw error;
      }

      // Refresh orders
      await fetchOrders();
    } catch (error) {
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const deleteOrder = async (id: string) => {
    try {
      setLoading(true);
      const { error } = await supabase
        .from('orders')
        .delete()
        .eq('id', id);

      if (error) {
        throw error;
      }

      // Optimistic update
      setOrders((prev) => prev.filter((order) => order.id !== id));
    } catch (error) {
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const deleteOrders = async (ids: string[]) => {
    if (ids.length === 0) return;
    try {
      setLoading(true);
      const { error } = await supabase
        .from('orders')
        .delete()
        .in('id', ids);

      if (error) {
        throw error;
      }

      // Optimistic update
      setOrders((prev) => prev.filter((order) => !ids.includes(order.id)));
    } catch (error) {
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const getOrdersByStatus = (status: OrderStatus | 'all'): Order[] => {
    let filtered = orders;
    if (selectedDistribution) {
      filtered = filtered.filter(order => order.distributionId === selectedDistribution.id);
    }
    if (status === 'all') return filtered;
    return filtered.filter((order) => order.status === status);
  };

  const getOrderStats = () => {
    const filteredOrders = selectedDistribution
      ? orders.filter(o => o.distributionId === selectedDistribution.id)
      : orders;

    return {
      draft: filteredOrders.filter((o) => o.status === 'draft').length,
      pending: filteredOrders.filter((o) => o.status === 'pending').length,
      approved: filteredOrders.filter((o) => o.status === 'approved').length,
      rejected: filteredOrders.filter((o) => o.status === 'rejected').length,
      total: filteredOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    };
  };

  const getUnexportedOrders = (): Order[] => {
    return orders.filter((order) => !order.exported);
  };

  const markOrdersAsExported = async (orderIds: string[]) => {
    if (orderIds.length === 0) return;

    try {
      setLoading(true);

      const { error } = await supabase
        .from('orders')
        .update({ exported: true })
        .in('id', orderIds);

      if (error) {
        throw error;
      }

      // Update local state
      setOrders((prev) =>
        prev.map((order) =>
          orderIds.includes(order.id) ? { ...order, exported: true } : order
        )
      );
    } catch (error) {
      throw error;
    } finally {
      setLoading(false);
    }
  };

  return (
    <OrdersContext.Provider
      value={{
        orders,
        loading,
        refreshOrders: fetchOrders,
        addOrder,
        updateOrder,
        deleteOrder,
        deleteOrders,
        getOrdersByStatus,
        getOrderStats,
        getUnexportedOrders,
        markOrdersAsExported,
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

