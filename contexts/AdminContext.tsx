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

export interface NewStoreData {
  name: string;
  address: string;
  phone?: string;
  latitude: number;
  longitude: number;
  imageUrl?: string;
}

export interface NewSalesmanData {
  salesmanId: string;
  salesmanName: string;
  email?: string;
  phone?: string;
  pin?: string;
}

export interface NewOrderItem {
  productId: string;
  productName: string;
  productCode: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface NewOrderData {
  salesmanUserId: string;
  storeId: string;
  storeName: string;
  storeAddress: string;
  items: NewOrderItem[];
  totalAmount: number;
  status: OrderStatus;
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
  deleteStores: (storeIds: string[]) => Promise<void>;
  deleteSalesmen: (salesmanIds: string[]) => Promise<void>;
  updateSalesmanStatus: (salesmanId: string, isActive: boolean) => Promise<void>;
  addStore: (storeData: NewStoreData) => Promise<void>;
  addSalesman: (salesmanData: NewSalesmanData) => Promise<void>;
  createOrder: (orderData: NewOrderData) => Promise<void>;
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
      // Fetch all data in parallel with individual error handling
      await Promise.allSettled([
        fetchSalesmen(),
        fetchOrders(),
        fetchStores(),
      ]);
    } catch (error) {
      console.error('Error fetching admin data:', error);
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

      if (usersData && usersData.length > 0) {
        // Fetch all orders in one query
        const { data: allOrders } = await supabase
          .from('orders')
          .select('user_id, total_amount');

        // Fetch all stores in one query
        const { data: allStores } = await supabase
          .from('stores')
          .select('registered_by');

        // Build maps for quick lookup
        const ordersByUser = new Map<string, { count: number; revenue: number }>();
        const storesByUser = new Map<string, number>();

        // Process orders
        allOrders?.forEach((order: any) => {
          const current = ordersByUser.get(order.user_id) || { count: 0, revenue: 0 };
          ordersByUser.set(order.user_id, {
            count: current.count + 1,
            revenue: current.revenue + (order.total_amount || 0),
          });
        });

        // Process stores
        allStores?.forEach((store: any) => {
          if (store.registered_by) {
            const current = storesByUser.get(store.registered_by) || 0;
            storesByUser.set(store.registered_by, current + 1);
          }
        });

        // Map salesmen with their stats
        const salesmenWithStats: AdminSalesman[] = usersData.map((user: any) => {
          const orderStats = ordersByUser.get(user.id) || { count: 0, revenue: 0 };
          const storeCount = storesByUser.get(user.id) || 0;

          return {
            id: user.id,
            salesmanId: user.salesman_id,
            salesmanName: user.salesman_name,
            email: user.email,
            phone: user.phone,
            isActive: user.is_active,
            createdAt: user.created_at,
            orderCount: orderStats.count,
            totalRevenue: orderStats.revenue,
            storesRegistered: storeCount,
          };
        });

        setSalesmen(salesmenWithStats);

        // Update stats
        setStats(prev => ({
          ...prev,
          totalSalesmen: salesmenWithStats.length,
          activeSalesmen: salesmenWithStats.filter(s => s.isActive).length,
        }));
      } else {
        setSalesmen([]);
        setStats(prev => ({
          ...prev,
          totalSalesmen: 0,
          activeSalesmen: 0,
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

      const mappedOrders: AdminOrder[] = (data || []).map((order: any) => ({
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

      const mappedStores: AdminStore[] = (data || []).map((store: any) => ({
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
    } catch (error) {
      console.error('Error in fetchStores:', error);
    }
  };

  const approveOrder = async (orderId: string) => {
    try {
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
    }
  };

  const rejectOrder = async (orderId: string) => {
    try {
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
    }
  };

  const deleteStores = async (storeIds: string[]) => {
    try {
      const { error } = await supabase
        .from('stores')
        .delete()
        .in('id', storeIds);

      if (error) throw error;

      // Update local state
      setStores(prev => prev.filter(store => !storeIds.includes(store.id)));

      // Update stats
      setStats(prev => ({
        ...prev,
        totalStores: prev.totalStores - storeIds.length,
      }));
    } catch (error) {
      console.error('Error deleting stores:', error);
      throw error;
    }
  };

  const deleteSalesmen = async (salesmanIds: string[]) => {
    try {
      // Get the salesmen to be deleted to calculate stats
      const salesmenToDelete = salesmen.filter(s => salesmanIds.includes(s.id));
      const activeCount = salesmenToDelete.filter(s => s.isActive).length;

      const { error } = await supabase
        .from('users')
        .delete()
        .in('id', salesmanIds);

      if (error) throw error;

      // Update local state
      setSalesmen(prev => prev.filter(salesman => !salesmanIds.includes(salesman.id)));

      // Update stats
      setStats(prev => ({
        ...prev,
        totalSalesmen: prev.totalSalesmen - salesmanIds.length,
        activeSalesmen: prev.activeSalesmen - activeCount,
      }));
    } catch (error) {
      console.error('Error deleting salesmen:', error);
      throw error;
    }
  };

  const updateSalesmanStatus = async (salesmanId: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('users')
        .update({ is_active: isActive })
        .eq('id', salesmanId);

      if (error) throw error;

      // Update local state
      setSalesmen(prev =>
        prev.map(salesman =>
          salesman.id === salesmanId ? { ...salesman, isActive } : salesman
        )
      );

      // Update stats
      setStats(prev => ({
        ...prev,
        activeSalesmen: isActive ? prev.activeSalesmen + 1 : prev.activeSalesmen - 1,
      }));
    } catch (error) {
      console.error('Error updating salesman status:', error);
      throw error;
    }
  };

  const addStore = async (storeData: NewStoreData) => {
    try {
      const { data, error } = await supabase
        .from('stores')
        .insert([{
          name: storeData.name,
          address: storeData.address,
          phone: storeData.phone || null,
          latitude: storeData.latitude,
          longitude: storeData.longitude,
          is_default: true,
          registered_by: null,
          image_url: storeData.imageUrl || null,
        }])
        .select()
        .single();

      if (error) throw error;

      // Update local state
      const newStore: AdminStore = {
        id: data.id,
        name: data.name,
        address: data.address,
        phone: data.phone,
        latitude: data.latitude,
        longitude: data.longitude,
        isDefault: data.is_default,
        registeredBy: data.registered_by,
        registeredByName: null,
        createdAt: data.created_at,
      };

      setStores(prev => [newStore, ...prev]);

      // Update stats
      setStats(prev => ({
        ...prev,
        totalStores: prev.totalStores + 1,
      }));
    } catch (error) {
      console.error('Error adding store:', error);
      throw error;
    }
  };

  const addSalesman = async (salesmanData: NewSalesmanData) => {
    try {
      // Check if salesman ID already exists
      const { data: existingUser } = await supabase
        .from('users')
        .select('salesman_id')
        .eq('salesman_id', salesmanData.salesmanId)
        .single();

      if (existingUser) {
        throw new Error('A user with this Salesman ID already exists');
      }

      // Hash the PIN if provided
      let hashedPin = null;
      if (salesmanData.pin) {
        const { hashPin } = await import('../utils/pinUtils');
        hashedPin = await hashPin(salesmanData.pin);
      }

      const { data, error } = await supabase
        .from('users')
        .insert([{
          salesman_id: salesmanData.salesmanId,
          salesman_name: salesmanData.salesmanName,
          email: salesmanData.email || null,
          phone: salesmanData.phone || null,
          pin: hashedPin,
          role: 'salesman',
          is_active: true,
        }])
        .select()
        .single();

      if (error) throw error;

      // Update local state
      const newSalesman: AdminSalesman = {
        id: data.id,
        salesmanId: data.salesman_id,
        salesmanName: data.salesman_name,
        email: data.email,
        phone: data.phone,
        isActive: data.is_active,
        createdAt: data.created_at,
        orderCount: 0,
        totalRevenue: 0,
        storesRegistered: 0,
      };

      setSalesmen(prev => [newSalesman, ...prev]);

      // Update stats
      setStats(prev => ({
        ...prev,
        totalSalesmen: prev.totalSalesmen + 1,
        activeSalesmen: prev.activeSalesmen + 1,
      }));
    } catch (error) {
      console.error('Error adding salesman:', error);
      throw error;
    }
  };

  const getOrdersByStatus = (status: OrderStatus | 'all'): AdminOrder[] => {
    if (status === 'all') return orders;
    return orders.filter(order => order.status === status);
  };

  const getOrdersBySalesman = (salesmanId: string): AdminOrder[] => {
    return orders.filter(order => order.salesmanId === salesmanId);
  };

  const createOrder = async (orderData: NewOrderData) => {
    try {
      // Get salesman info
      const salesman = salesmen.find(s => s.id === orderData.salesmanUserId);
      if (!salesman) {
        throw new Error('Salesman not found');
      }

      // 1. Insert Order
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert([
          {
            user_id: orderData.salesmanUserId,
            store_id: orderData.storeId,
            store_name: orderData.storeName,
            store_address: orderData.storeAddress,
            total_amount: orderData.totalAmount,
            status: orderData.status,
            location_verified: true, // Admin orders are verified by default
            order_number: `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          },
        ])
        .select()
        .single();

      if (orderError) throw orderError;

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

        if (itemsError) throw itemsError;
      }

      // Add to local state
      const newOrder: AdminOrder = {
        id: order.id,
        orderNumber: order.order_number,
        userId: order.user_id,
        salesmanId: salesman.salesmanId,
        salesmanName: salesman.salesmanName,
        storeId: order.store_id,
        storeName: order.store_name,
        storeAddress: order.store_address,
        totalAmount: order.total_amount,
        status: order.status,
        locationVerified: order.location_verified,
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
        items: orderData.items.map((item, index) => ({
          id: `temp-${index}`,
          productName: item.productName,
          productCode: item.productCode,
          price: item.price,
          quantity: item.quantity,
          lineTotal: item.lineTotal,
        })),
      };

      setOrders(prev => [newOrder, ...prev]);

      // Update stats
      if (orderData.status === 'pending') {
        setStats(prev => ({
          ...prev,
          totalOrders: prev.totalOrders + 1,
          pendingOrders: prev.pendingOrders + 1,
          totalRevenue: prev.totalRevenue + orderData.totalAmount,
        }));
      } else if (orderData.status === 'approved') {
        setStats(prev => ({
          ...prev,
          totalOrders: prev.totalOrders + 1,
          approvedOrders: prev.approvedOrders + 1,
          totalRevenue: prev.totalRevenue + orderData.totalAmount,
        }));
      }
    } catch (error) {
      console.error('Error creating order:', error);
      throw error;
    }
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
        deleteStores,
        deleteSalesmen,
        updateSalesmanStatus,
        addStore,
        addSalesman,
        createOrder,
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
