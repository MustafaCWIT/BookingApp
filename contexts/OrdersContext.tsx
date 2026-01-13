import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useDistributions } from './DistributionsContext';
import { getFromStorage, saveToStorage, removeFromStorage, KEYS } from '../services/OfflineStorage';
import { useNetwork } from './NetworkContext';

export type OrderStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'exported';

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
  orderDate: string; // User-selected date from distribution modal (YYYY-MM-DD format)
  isOffline?: boolean;
  deliverySmId?: string; // Assigned delivery salesman's salesman_id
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
  const { userId, salesmanId } = useAuth();
  const { selectedDistribution, selectedDate } = useDistributions();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const { isConnected } = useNetwork();

  // Sync pending orders when online
  useEffect(() => {
    if (isConnected && userId) {
      syncPendingOrders();
    }
  }, [isConnected, userId]);

  const syncPendingOrders = async () => {
    try {
      const pendingOrders = await getFromStorage(KEYS.PENDING_ORDERS);
      if (!pendingOrders || !Array.isArray(pendingOrders) || pendingOrders.length === 0) return;

    

      let syncedCount = 0;
      const remainingOrders: Order[] = [];

      for (const orderData of pendingOrders) {
        try {
          // Re-insert order logic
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
                distribution_id: orderData.distributionId,
                order_number: `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                created_at: orderData.createdAt,
                order_date: orderData.orderDate,
                delivery_sm_id: orderData.deliverySmId, // Assigned delivery salesman
              },
            ])
            .select()
            .single();

          if (orderError) throw orderError;

          if (order && orderData.items.length > 0) {
            const itemsToInsert = orderData.items.map((item: any) => ({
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

            if (itemsError) throw itemsError;
          }
          syncedCount++;
        } catch (error) {
         
          remainingOrders.push(orderData); // Keep it to try again later
        }
      }

      // Update storage with remaining orders (failed ones)
      if (remainingOrders.length > 0) {
        await saveToStorage(KEYS.PENDING_ORDERS, remainingOrders);
      } else {
        await removeFromStorage(KEYS.PENDING_ORDERS);
      }

      if (syncedCount > 0) {
        await fetchOrders(); // Refresh to get real IDs
      }

    } catch (error) {
      
    }
  };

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

      // Load cached orders first
      const cachedOrders = await getFromStorage(KEYS.ORDERS) || [];
      const pendingOrders = await getFromStorage(KEYS.PENDING_ORDERS) || [];

      const combinedOffline = [...pendingOrders, ...cachedOrders];
      if (combinedOffline.length > 0) {
        setOrders(combinedOffline);
      }

      if (!isConnected) {
        setLoading(false);
        return;
      }

      // Fetch orders and their items
      const { data, error } = await supabase
        .from('orders')
        .select(`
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
          orderDate: order.order_date || order.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
          items: order.order_items.map((item: any) => ({
            id: item.id,
            productId: item.products?.product_id, // Map integer product_id directly to productId
            intProductId: item.products?.product_id, // Keep for backward compatibility if needed, or remove if not used elsewhere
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
          deliverySmId: order.delivery_sm_id, // Assigned delivery salesman
        }));

        // Save fresh data to storage
        await saveToStorage(KEYS.ORDERS, mappedOrders);

        // Merge with pending if any
        const currentPending = await getFromStorage(KEYS.PENDING_ORDERS) || [];
        setOrders([...currentPending, ...mappedOrders]);
      }
    } catch (error) {
      // Silent catch
    } finally {
      setLoading(false);
    }
  };

  // Find delivery salesman assigned to this booker
  const findDeliverySalesman = async (): Promise<string | null> => {
    if (!salesmanId) return null;

    try {
      // Find delivery user whose assigned_booker_ids contains current booker's salesmanId
      const { data, error } = await supabase
        .from('users')
        .select('salesman_id')
        .eq('role', 'delivery')
        .eq('is_active', true)
        .contains('assigned_booker_ids', [salesmanId]);

      if (error) {
        console.error('Error finding delivery salesman:', error);
        return null;
      }

      // Return the first matching delivery salesman's salesman_id
      if (data && data.length > 0) {
        return data[0].salesman_id;
      }

      return null;
    } catch (error) {
      console.error('Error in findDeliverySalesman:', error);
      return null;
    }
  };

  const addOrder = async (orderData: Omit<Order, 'id' | 'date' | 'time' | 'exported'> & { locationVerified: boolean }) => {
    if (!userId) {
      return;
    }

    try {
      setLoading(true);

      // Use current date/time for created_at
      const now = new Date();
      const createdAtIso = now.toISOString();
      // Store the user-selected date in YYYY-MM-DD format for order_date
      const orderDateStr = selectedDate.toISOString().split('T')[0];

      // Find assigned delivery salesman for this booker
      const deliverySmId = await findDeliverySalesman();

      if (!isConnected) {
        // Handle Offline Order Creation
        const offlineId = `OFFLINE_${Date.now()}`;
        const newOfflineOrder: Order = {
          id: offlineId,
          storeId: orderData.storeId,
          storeName: orderData.storeName,
          storeAddress: orderData.storeAddress,
          totalAmount: orderData.totalAmount,
          status: orderData.status,
          exported: false,
          locationVerified: orderData.locationVerified,
          distributionId: selectedDistribution?.id,
          items: orderData.items,
          createdAt: createdAtIso,
          orderDate: orderDateStr,
          date: now.toLocaleDateString('en-GB'),
          time: now.toLocaleTimeString(),
          isOffline: true,
          deliverySmId: deliverySmId || undefined, // Assigned delivery salesman
        };

        const currentPending = await getFromStorage(KEYS.PENDING_ORDERS) || [];
        const updatedPending = [...currentPending, newOfflineOrder];
        await saveToStorage(KEYS.PENDING_ORDERS, updatedPending);

        // Optimistically update UI
        setOrders(prev => [newOfflineOrder, ...prev]);
        setLoading(false);
        return;
      }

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
            created_at: createdAtIso, // Current date/time when order is created
            order_date: orderDateStr, // User-selected date from distribution modal
            delivery_sm_id: deliverySmId, // Assigned delivery salesman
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
      exported: filteredOrders.filter((o) => o.status === 'exported').length,
      total: filteredOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    };
  };

  const getUnexportedOrders = (): Order[] => {
    let filtered = orders.filter((order) => !order.exported);
    if (selectedDistribution) {
      filtered = filtered.filter(order => order.distributionId === selectedDistribution.id);
    }
    return filtered;
  };

  const markOrdersAsExported = async (orderIds: string[]) => {
    if (orderIds.length === 0) return;

    try {
      setLoading(true);

      // Separate offline orders from online orders
      const offlineOrderIds = orderIds.filter(id => id.startsWith('OFFLINE_'));
      const onlineOrderIds = orderIds.filter(id => !id.startsWith('OFFLINE_'));

      // Update online orders in Supabase
      if (onlineOrderIds.length > 0) {
        const { error } = await supabase
          .from('orders')
          .update({ exported: true, status: 'exported' })
          .in('id', onlineOrderIds);

        if (error) {
         
        }
      }

      // Update offline orders in storage
      if (offlineOrderIds.length > 0) {
        const pendingOrders = await getFromStorage(KEYS.PENDING_ORDERS) || [];
        const updatedPending = pendingOrders.map((order: Order) =>
          offlineOrderIds.includes(order.id) ? { ...order, exported: true, status: 'exported' as OrderStatus } : order
        );
        await saveToStorage(KEYS.PENDING_ORDERS, updatedPending);
      }

      // Update local state for all orders
      setOrders((prev) =>
        prev.map((order) =>
          orderIds.includes(order.id) ? { ...order, exported: true, status: 'exported' as OrderStatus } : order
        )
      );

      // Also update the cached orders in storage
      const cachedOrders = await getFromStorage(KEYS.ORDERS) || [];
      const updatedCached = cachedOrders.map((order: Order) =>
        orderIds.includes(order.id) ? { ...order, exported: true, status: 'exported' as OrderStatus } : order
      );
      await saveToStorage(KEYS.ORDERS, updatedCached);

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

