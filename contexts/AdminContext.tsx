import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

export type OrderStatus = 'draft' | 'pending' | 'approved' | 'rejected';

export interface AdminSalesman {
  id: string;
  salesmanId: string;
  salesmanName: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  totalRevenue: number;
  storesRegistered: number;
}

export interface AdminOrderItem {
  id: string;
  productName: string;
  productCode: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  userId: string;
  salesmanId: string;
  salesmanName: string;
  storeId: string | null;
  storeName: string;
  storeAddress: string;
  items: AdminOrderItem[];
  totalAmount: number;
  status: OrderStatus;
  locationVerified: boolean;
  createdAt: string;
  date: string;
  time: string;
}

export interface AdminStore {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  latitude: number;
  longitude: number;
  isDefault: boolean;
  registeredBy: string | null;
  registeredByName: string | null;
  createdAt: string;
}

export interface AdminStats {
  totalSalesmen: number;
  activeSalesmen: number;
  totalOrders: number;
  pendingOrders: number;
  approvedOrders: number;
  rejectedOrders: number;
  totalRevenue: number;
  totalStores: number;
}

interface AdminContextType {
  salesmen: AdminSalesman[];
  orders: AdminOrder[];
  stores: AdminStore[];
  stats: AdminStats;
  loading: boolean;
  refreshData: () => Promise<void>;
  approveOrder: (orderId: string) => Promise<void>;
  rejectOrder: (orderId: string) => Promise<void>;
  getOrdersByStatus: (status: OrderStatus | 'all') => AdminOrder[];
  getOrdersBySalesman: (salesmanId: string) => AdminOrder[];
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const AdminProvider = ({ children }: { children: ReactNode }) => {
  const { userId, isAdmin } = useAuth();
  const [salesmen, setSalesmen] = useState<AdminSalesman[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [stores, setStores] = useState<AdminStore[]>([]);
  const [stats, setStats] = useState<AdminStats>({
    totalSalesmen: 0,
    activeSalesmen: 0,
    totalOrders: 0,
    pendingOrders: 0,
    approvedOrders: 0,
    rejectedOrders: 0,
    totalRevenue: 0,
    totalStores: 0,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (userId && isAdmin) {
      fetchAllData();
    }
  }, [userId, isAdmin]);

  const fetchAllData = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      await Promise.all([
        fetchSalesmen(),
        fetchOrders(),
        fetchStores(),
      ]);
    } finally {
      setLoading(false);
    }
  };

  const fetchSalesmen = async () => {
    try {
      // Fetch all users who are salesmen
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('*')
        .eq('role', 'salesman')
        .order('created_at', { ascending: false });

      if (usersError) {
        console.error('Error fetching salesmen:', usersError);
        return;
      }

      if (usersData) {
        // For each salesman, get their order count and revenue
        const salesmenWithStats: AdminSalesman[] = await Promise.all(
          usersData.map(async (user: any) => {
            // Get order stats
            const { data: orderStats } = await supabase
              .from('orders')
              .select('total_amount')
              .eq('user_id', user.id);

            // Get stores registered count
            const { count: storeCount } = await supabase
              .from('stores')
              .select('*', { count: 'exact', head: true })
              .eq('registered_by', user.id);

            const orderCount = orderStats?.length || 0;
            const totalRevenue = orderStats?.reduce((sum: number, order: any) => sum + (order.total_amount || 0), 0) || 0;

            return {
              id: user.id,
              salesmanId: user.salesman_id,
              salesmanName: user.salesman_name,
              email: user.email,
              phone: user.phone,
              isActive: user.is_active,
              createdAt: user.created_at,
              orderCount,
              totalRevenue,
              storesRegistered: storeCount || 0,
            };
          })
        );

        setSalesmen(salesmenWithStats);

        // Update stats
        setStats(prev => ({
          ...prev,
          totalSalesmen: salesmenWithStats.length,
          activeSalesmen: salesmenWithStats.filter(s => s.isActive).length,
        }));
      }
    } catch (error) {
      console.error('Error in fetchSalesmen:', error);
    }
  };

  const fetchOrders = async () => {
    try {
      // Fetch all orders with their items and user info
      // Use !orders_user_id_fkey to specify which relationship to use
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          users!orders_user_id_fkey (salesman_id, salesman_name),
          order_items (
            *,
            products (name, product_code, price)
          )
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching orders:', error);
        return;
      }

      if (data) {
        const mappedOrders: AdminOrder[] = data.map((order: any) => ({
          id: order.id,
          orderNumber: order.order_number,
          userId: order.user_id,
          salesmanId: order.users?.salesman_id || 'Unknown',
          salesmanName: order.users?.salesman_name || 'Unknown',
          storeId: order.store_id,
          storeName: order.store_name,
          storeAddress: order.store_address,
          totalAmount: order.total_amount,
          status: order.status,
          locationVerified: order.location_verified ?? true,
          createdAt: order.created_at,
          date: new Date(order.created_at).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
          time: new Date(order.created_at).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }),
          items: order.order_items?.map((item: any) => ({
            id: item.id,
            productName: item.product_name || item.products?.name,
            productCode: item.product_code || item.products?.product_code,
            price: item.price,
            quantity: item.quantity,
            lineTotal: item.line_total,
          })) || [],
        }));

        setOrders(mappedOrders);

        // Update stats
        const pendingCount = mappedOrders.filter(o => o.status === 'pending').length;
        const approvedCount = mappedOrders.filter(o => o.status === 'approved').length;
        const rejectedCount = mappedOrders.filter(o => o.status === 'rejected').length;
        const totalRevenue = mappedOrders.reduce((sum, o) => sum + o.totalAmount, 0);

        setStats(prev => ({
          ...prev,
          totalOrders: mappedOrders.length,
          pendingOrders: pendingCount,
          approvedOrders: approvedCount,
          rejectedOrders: rejectedCount,
          totalRevenue,
        }));
      }
    } catch (error) {
      console.error('Error in fetchOrders:', error);
    }
  };

  const fetchStores = async () => {
    try {
      // Fetch all stores with registered user info
      const { data, error } = await supabase
        .from('stores')
        .select(`
          *,
          users:registered_by (salesman_name)
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching stores:', error);
        return;
      }

      if (data) {
        const mappedStores: AdminStore[] = data.map((store: any) => ({
          id: store.id,
          name: store.name,
          address: store.address,
          phone: store.phone,
          latitude: store.latitude,
          longitude: store.longitude,
          isDefault: store.is_default,
          registeredBy: store.registered_by,
          registeredByName: store.users?.salesman_name || null,
          createdAt: store.created_at,
        }));

        setStores(mappedStores);

        setStats(prev => ({
          ...prev,
          totalStores: mappedStores.length,
        }));
      }
    } catch (error) {
      console.error('Error in fetchStores:', error);
    }
  };

  const approveOrder = async (orderId: string) => {
    try {
      setLoading(true);
      const { error } = await supabase
        .from('orders')
        .update({
          status: 'approved',
          approved_at: new Date().toISOString(),
          approved_by: userId,
        })
        .eq('id', orderId);

      if (error) throw error;

      // Update local state
      setOrders(prev =>
        prev.map(order =>
          order.id === orderId ? { ...order, status: 'approved' as OrderStatus } : order
        )
      );

      // Update stats
      setStats(prev => ({
        ...prev,
        pendingOrders: prev.pendingOrders - 1,
        approvedOrders: prev.approvedOrders + 1,
      }));
    } catch (error) {
      console.error('Error approving order:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const rejectOrder = async (orderId: string) => {
    try {
      setLoading(true);
      const { error } = await supabase
        .from('orders')
        .update({ status: 'rejected' })
        .eq('id', orderId);

      if (error) throw error;

      // Update local state
      setOrders(prev =>
        prev.map(order =>
          order.id === orderId ? { ...order, status: 'rejected' as OrderStatus } : order
        )
      );

      // Update stats
      setStats(prev => ({
        ...prev,
        pendingOrders: prev.pendingOrders - 1,
        rejectedOrders: prev.rejectedOrders + 1,
      }));
    } catch (error) {
      console.error('Error rejecting order:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const getOrdersByStatus = (status: OrderStatus | 'all'): AdminOrder[] => {
    if (status === 'all') return orders;
    return orders.filter(order => order.status === status);
  };

  const getOrdersBySalesman = (salesmanId: string): AdminOrder[] => {
    return orders.filter(order => order.salesmanId === salesmanId);
  };

  return (
    <AdminContext.Provider
      value={{
        salesmen,
        orders,
        stores,
        stats,
        loading,
        refreshData: fetchAllData,
        approveOrder,
        rejectOrder,
        getOrdersByStatus,
        getOrdersBySalesman,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (context === undefined) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};
