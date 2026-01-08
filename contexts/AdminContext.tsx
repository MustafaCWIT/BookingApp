import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase, Distribution } from '../lib/supabase';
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
  distributionId: string | null;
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
  distributionId: string;
  createdAt: string;
  customerName?: string | null;
  customerTypeId?: number | null;
  areaName?: string | null;
  popType?: string | null;
  orderBookerName?: string | null;
  obId?: number | null;
  SelesmenName?: string | null;
  smId?: number | null;
  WeekDayName?: string | null;
  obSheetSeqNo?: number | null;
  GSTStatus?: string | null;
  distId?: number | null;
}

export interface AdminProduct {
  id: string;
  name: string;
  code: string;
  price: number;
  category: string;
  stock: number;
  distributionId: string | null;
  imageUrl: string | null;
  productId?: number | null;
  distId?: number | null;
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
  totalProducts: number;
}

export interface NewStoreData {
  name: string;
  address: string;
  phone?: string;
  latitude: number;
  longitude: number;
  imageUrl?: string;
  distributionId: string;
}

export interface NewSalesmanData {
  salesmanId: string;
  salesmanName: string;
  email?: string;
  phone?: string;
  pin?: string;
  distributionId: string;
}

export interface NewOrderItem {
  productId: string;
  productName: string;
  productCode: string;
  price: number;
  quantity: number;
  lineTotal: number;
}


export interface AdminDistribution extends Distribution {
  userCount: number;
  storeCount: number;
  productCount: number;
}

export interface NewDistributionData {
  name: string;
  code: string;
  description?: string;
}

export interface DistributionUser {
  id: string; // user_distribution id
  userId: string;
  userName: string;
  email: string | null;
  isDefault: boolean;
  assignedAt: string;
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
  products: AdminProduct[];
  distributions: AdminDistribution[];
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
  addDistribution: (data: NewDistributionData) => Promise<void>;
  updateDistribution: (id: string, data: Partial<NewDistributionData>) => Promise<void>;
  toggleDistributionStatus: (id: string, isActive: boolean) => Promise<void>;
  deleteDistribution: (id: string) => Promise<void>;
  getDistributionUsers: (distributionId: string) => Promise<DistributionUser[]>;
  assignUserToDistribution: (userId: string, distributionId: string) => Promise<void>;
  removeUserFromDistribution: (id: string) => Promise<void>;
  assignStoreToDistribution: (storeId: string, distributionId: string) => Promise<void>;
  removeStoreFromDistribution: (storeId: string) => Promise<void>;
  assignProductToDistribution: (productId: string, distributionId: string) => Promise<void>;
  removeProductFromDistribution: (productId: string) => Promise<void>;
  loadingStats: boolean;
  loadingOrders: boolean;
  loadingStores: boolean;
  loadingProducts: boolean;
  loadingSalesmen: boolean;
  loadingDistributions: boolean;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const AdminProvider = ({ children }: { children: ReactNode }) => {
  const { userId, isAdmin } = useAuth();
  const [salesmen, setSalesmen] = useState<AdminSalesman[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [stores, setStores] = useState<AdminStore[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [distributions, setDistributions] = useState<AdminDistribution[]>([]);
  const [stats, setStats] = useState<AdminStats>({
    totalSalesmen: 0,
    activeSalesmen: 0,
    totalOrders: 0,
    pendingOrders: 0,
    approvedOrders: 0,
    rejectedOrders: 0,
    totalRevenue: 0,
    totalStores: 0,
    totalProducts: 0,
  });
  const [loading, setLoading] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingStores, setLoadingStores] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingSalesmen, setLoadingSalesmen] = useState(false);
  const [loadingDistributions, setLoadingDistributions] = useState(false);

  useEffect(() => {
    if (userId && isAdmin) {
      fetchAllData();
    }
  }, [userId, isAdmin]);

  const fetchAllData = async () => {
    if (!isAdmin) {
      return;
    }
    setLoading(true);
    const start = Date.now();
    try {
      // Start all fetches in parallel
      const fetches = [
        fetchStats(),
        fetchSalesmen(),
        fetchOrders(),
        fetchStores(),
        fetchProducts(),
        fetchDistributions(),
      ];

      await Promise.allSettled(fetches);

      const end = Date.now();
      console.log(`fetchAllData took ${end - start}ms`);

      // We set loading to false here, but individual states may have cleared earlier
    } catch (error) {
      console.error('Error in fetchAllData:', error);
    } finally {
      setLoading(false);
    }
  };


  async function fetchStats() {
    setLoadingStats(true);
    console.time('fetchStats');
    try {

      const [
        { count: totalSalesmen },
        { count: activeSalesmen },
        { count: totalOrders },
        { count: pendingOrders },
        { count: approvedOrders },
        { count: rejectedOrders },
        { data: revenueData },
        { count: totalStores },
        { count: totalProducts }
      ] = await Promise.all([
        supabase.from('users').select('*', { count: 'exact', head: true }).eq('role', 'salesman'),
        supabase.from('users').select('*', { count: 'exact', head: true }).eq('role', 'salesman').eq('is_active', true),
        supabase.from('orders').select('*', { count: 'exact', head: true }),
        supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
        supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'rejected'),
        supabase.from('orders').select('total_amount').eq('status', 'approved'),
        supabase.from('stores').select('*', { count: 'exact', head: true }),
        supabase.from('products').select('*', { count: 'exact', head: true })
      ]);

      const totalRevenue = revenueData?.reduce((sum, o) => sum + (o.total_amount || 0), 0) || 0;

      setStats({
        totalSalesmen: totalSalesmen || 0,
        activeSalesmen: activeSalesmen || 0,
        totalOrders: totalOrders || 0,
        pendingOrders: pendingOrders || 0,
        approvedOrders: approvedOrders || 0,
        rejectedOrders: rejectedOrders || 0,
        totalRevenue,
        totalStores: totalStores || 0,
        totalProducts: totalProducts || 0,
      });

    } finally {
      setLoadingStats(false);
      console.timeEnd('fetchStats');
    }
  };

  async function fetchSalesmen() {
    setLoadingSalesmen(true);
    console.time('fetchSalesmen');
    try {
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('*')
        .eq('role', 'salesman')
        .order('created_at', { ascending: false });

      if (usersError) {

        return;
      }

      if (usersData && usersData.length > 0) {
        const { data: allOrders } = await supabase
          .from('orders')
          .select('user_id, total_amount');

        const { data: allStores } = await supabase
          .from('stores')
          .select('registered_by');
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
      } else {

        setSalesmen([]);
      }
    } finally {
      setLoadingSalesmen(false);
      console.timeEnd('fetchSalesmen');
    }
  };

  async function fetchOrders() {
    setLoadingOrders(true);
    console.time('fetchOrders');
    try {

      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          users!orders_user_id_fkey (salesman_id, salesman_name),
          stores (distribution_id),
          order_items (
            *,
            products (name, product_code, price)
          )
        `)
        .order('created_at', { ascending: false });

      if (error) {

        return;
      }

      const mappedOrders: AdminOrder[] = (data || []).map((order: any, index: number) => ({
        id: order.id,
        orderNumber: (data.length - index).toString(),
        userId: order.user_id,
        salesmanId: order.users?.salesman_id || 'Unknown',
        salesmanName: order.users?.salesman_name || 'Unknown',
        storeId: order.store_id,
        storeName: order.store_name,
        storeAddress: order.store_address,
        totalAmount: order.total_amount,
        status: order.status,
        locationVerified: order.location_verified ?? true,
        distributionId: order.stores?.distribution_id || null,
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
    } finally {
      setLoadingOrders(false);
      console.timeEnd('fetchOrders');
    }
  };

  async function fetchStores() {
    setLoadingStores(true);
    console.time('fetchStores');
    try {
      let allData: any[] = [];
      let from = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from('stores')
          .select(`
            *,
            users:registered_by (salesman_name)
          `)
          .range(from, from + pageSize - 1)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching stores range:', from, error);
          break;
        }

        if (data && data.length > 0) {
          allData = [...allData, ...data];
          if (data.length < pageSize) {
            hasMore = false;
          } else {
            from += pageSize;
          }
        } else {
          hasMore = false;
        }
      }

      if (allData.length === 0) {
        setStores([]);
        return;
      }

      const mappedStores: AdminStore[] = allData.map((store: any) => ({
        id: store.id,
        name: store.name,
        address: store.address,
        phone: store.phone,
        latitude: store.latitude,
        longitude: store.longitude,
        isDefault: store.is_default,
        registeredBy: store.registered_by,
        registeredByName: store.users?.salesman_name || null,
        distributionId: store.distribution_id,
        createdAt: store.created_at,
        customerName: store.customer_name,
        customerTypeId: store.customer_type_id,
        areaName: store.area_name,
        popType: store.pop_type,
        orderBookerName: store.order_booker_name,
        obId: store.ob_id,
        SelesmenName: store.Selesmen_Name,
        smId: store.sm_id,
        WeekDayName: store.Week_day_Name,
        obSheetSeqNo: store.ob_sheet_seq_no,
        GSTStatus: store.GST_Status,
        distId: store.dist_id,
      }));

      setStores(mappedStores);
    } catch (error) {

    } finally {
      setLoadingStores(false);
      console.timeEnd('fetchStores');
    }
  };

  async function fetchProducts() {
    setLoadingProducts(true);
    console.time('fetchProducts');
    console.log('Fetching products from Supabase...');
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('name');

      if (error) {
        console.error('Error fetching products:', error);
        throw error;
      }

      if (data) {
        console.log(`Fetched ${data.length} products successfully.`);
        const mappedProducts: AdminProduct[] = data.map((product) => ({
          id: product.id,
          name: product.name,
          code: product.product_code,
          price: Number(product.price),
          category: product.category,
          stock: product.stock,
          distributionId: product.distribution_id,
          imageUrl: product.image_url,
          productId: product.product_id,
          distId: product.dist_id,
        }));
        setProducts(mappedProducts);
      }
    } finally {
      setLoadingProducts(false);
      console.timeEnd('fetchProducts');
    }
  };

  const approveOrder = async (orderId: string) => {
    // Optimistic update for stats and list
    const orderToApprove = orders.find(o => o.id === orderId);
    if (!orderToApprove) return;

    // Save previous state for rollback if needed (optional, keeping it simple for now)

    // Immediate UI update
    setOrders(prev =>
      prev.map(order =>
        order.id === orderId ? { ...order, status: 'approved' as OrderStatus } : order
      )
    );

    setStats(prev => ({
      ...prev,
      pendingOrders: Math.max(0, prev.pendingOrders - 1),
      approvedOrders: prev.approvedOrders + 1,
      totalRevenue: prev.totalRevenue + (orderToApprove.totalAmount || 0),
    }));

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

      // Final sync with server to ensure accuracy
      fetchStats();
    } catch (error) {
      // Revert local state on error
      fetchAllData();
      throw error;
    }
  };

  const rejectOrder = async (orderId: string) => {
    // Optimistic update
    const orderToReject = orders.find(o => o.id === orderId);
    if (!orderToReject) return;

    setOrders(prev =>
      prev.map(order =>
        order.id === orderId ? { ...order, status: 'rejected' as OrderStatus } : order
      )
    );

    setStats(prev => ({
      ...prev,
      pendingOrders: Math.max(0, prev.pendingOrders - 1),
      rejectedOrders: prev.rejectedOrders + 1,
    }));

    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: 'rejected' })
        .eq('id', orderId);

      if (error) throw error;

      // Final sync with server
      fetchStats();
    } catch (error) {
      fetchAllData();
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

      // Refresh distribution counts
      fetchDistributions();
    } catch (error) {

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

      // Refresh distribution counts
      fetchDistributions();
    } catch (error) {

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
          distribution_id: storeData.distributionId,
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
        distributionId: data.distribution_id,
        createdAt: data.created_at,
      };

      setStores(prev => [newStore, ...prev]);

      // Update stats
      setStats(prev => ({
        ...prev,
        totalStores: prev.totalStores + 1,
      }));

      // Refresh distribution counts
      fetchDistributions();
    } catch (error) {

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

      // Assign to distribution
      const { error: distError } = await supabase
        .from('user_distributions')
        .insert([{
          user_id: data.id,
          distribution_id: salesmanData.distributionId,
          is_default: true
        }]);

      if (distError) throw distError;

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

      // Refresh distribution counts
      fetchDistributions();
    } catch (error) {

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
        orderNumber: (orders.length + 1).toString(),
        userId: order.user_id,
        salesmanId: salesman.salesmanId,
        salesmanName: salesman.salesmanName,
        storeId: order.store_id,
        storeName: order.store_name,
        storeAddress: order.store_address,
        totalAmount: order.total_amount,
        status: order.status,
        locationVerified: order.location_verified,
        distributionId: null, // Admin created orders might not have store info yet in this simplified flow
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
      throw error;
    }
  };

  async function fetchDistributions() {
    setLoadingDistributions(true);
    console.time('fetchDistributions');
    console.log('Fetching distributions from Supabase...');
    try {
      const { data: distData, error: distError } = await supabase
        .from('distributions')
        .select('*')
        .order('name');

      if (distError) {
        console.error('Error fetching distributions:', distError);
        throw distError;
      }

      console.log(`Fetched ${distData.length} raw distributions. Loading stats...`);

      // Fetch counts for each distribution
      const distributionsWithStats = await Promise.all(distData.map(async (dist) => {
        const { count: userCount } = await supabase
          .from('user_distributions')
          .select('*', { count: 'exact', head: true })
          .eq('distribution_id', dist.id);

        const { count: storeCount } = await supabase
          .from('stores')
          .select('*', { count: 'exact', head: true })
          .eq('distribution_id', dist.id);

        const { count: productCount } = await supabase
          .from('products')
          .select('*', { count: 'exact', head: true })
          .eq('distribution_id', dist.id);

        return {
          id: dist.id,
          name: dist.name,
          code: dist.code,
          description: dist.description,
          isActive: dist.is_active,
          distId: dist.dist_id,
          clientName: dist.client_name,
          clientCode: dist.client_code,
          userCount: userCount || 0,
          storeCount: storeCount || 0,
          productCount: productCount || 0,
        };
      }));

      console.log('Distributions with stats loaded successfully.');
      setDistributions(distributionsWithStats);
    } finally {
      setLoadingDistributions(false);
      console.timeEnd('fetchDistributions');
    }
  }

  const addDistribution = async (data: NewDistributionData) => {
    try {
      const { data: newDist, error } = await supabase
        .from('distributions')
        .insert([{
          name: data.name,
          code: data.code,
          description: data.description,
          is_active: true
        }])
        .select()
        .single();

      if (error) throw error;

      const adminDist: AdminDistribution = {
        id: newDist.id,
        name: newDist.name,
        code: newDist.code,
        description: newDist.description,
        isActive: newDist.is_active,
        userCount: 0,
        storeCount: 0,
        productCount: 0,
      };

      setDistributions(prev => [...prev, adminDist].sort((a, b) => a.name.localeCompare(b.name)));
    } catch (error) {
      throw error;
    }
  };

  const updateDistribution = async (id: string, data: Partial<NewDistributionData>) => {
    try {
      const { error } = await supabase
        .from('distributions')
        .update({
          name: data.name,
          code: data.code,
          description: data.description
        })
        .eq('id', id);

      if (error) throw error;

      setDistributions(prev => prev.map(d =>
        d.id === id ? { ...d, ...data } : d
      ));
    } catch (error) {
      throw error;
    }
  };

  const toggleDistributionStatus = async (id: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('distributions')
        .update({ is_active: isActive })
        .eq('id', id);

      if (error) throw error;

      setDistributions(prev => prev.map(d =>
        d.id === id ? { ...d, isActive } : d
      ));
    } catch (error) {
      throw error;
    }
  };

  const deleteDistribution = async (id: string) => {
    try {
      // Check for dependencies first (could be done via RLS/Foreign Keys, but good to be explicit for UI feedback)
      const dist = distributions.find(d => d.id === id);
      if (dist) {
        if (dist.userCount > 0 || dist.storeCount > 0 || dist.productCount > 0) {
          throw new Error(`Cannot delete distribution. It has ${dist.userCount} users, ${dist.storeCount} stores, and ${dist.productCount} products associated with it.`);
        }
      }

      const { error } = await supabase
        .from('distributions')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setDistributions(prev => prev.filter(d => d.id !== id));
    } catch (error) {

      throw error;
    }
  };

  const getDistributionUsers = async (distributionId: string): Promise<DistributionUser[]> => {
    try {
      const { data, error } = await supabase
        .from('user_distributions')
        .select(`
                id,
                created_at,
                users (
                    id,
                    salesman_name,
                    email
                )
            `)
        .eq('distribution_id', distributionId);

      if (error) throw error;

      return data.map((item: any) => ({
        id: item.id,
        userId: item.users.id,
        userName: item.users.salesman_name,
        email: item.users.email,
        isDefault: false,
        assignedAt: item.created_at,
      }));
    } catch (error) {

      throw error;
    }
  };

  const assignUserToDistribution = async (userId: string, distributionId: string) => {
    try {
      // Check if assignment already exists
      const { data: existing } = await supabase
        .from('user_distributions')
        .select('id')
        .eq('user_id', userId)
        .eq('distribution_id', distributionId)
        .single();

      if (existing) {
        throw new Error('User is already assigned to this distribution');
      }

      const { error } = await supabase
        .from('user_distributions')
        .insert([{
          user_id: userId,
          distribution_id: distributionId,
        }]);

      if (error) throw error;

      // Refresh distributions counts
      fetchDistributions();
    } catch (error) {

      throw error;
    }
  };

  const removeUserFromDistribution = async (id: string) => {
    try {
      const { error } = await supabase
        .from('user_distributions')
        .delete()
        .eq('id', id);

      if (error) throw error;

      // Refresh distributions counts
      fetchDistributions();
    } catch (error) {

      throw error;
    }
  };


  const assignStoreToDistribution = async (storeId: string, distributionId: string) => {
    try {
      const { error } = await supabase
        .from('stores')
        .update({ distribution_id: distributionId })
        .eq('id', storeId);

      if (error) throw error;

      setStores(prev => prev.map(s =>
        s.id === storeId ? { ...s, distributionId } : s
      ));

      fetchDistributions();
    } catch (error) {
      throw error;
    }
  };

  const removeStoreFromDistribution = async (storeId: string) => {
    try {
      const { error } = await supabase
        .from('stores')
        .update({ distribution_id: null })
        .eq('id', storeId);

      if (error) throw error;

      setStores(prev => prev.map(s =>
        s.id === storeId ? { ...s, distributionId: '' } : s
      ));

      fetchDistributions();
    } catch (error) {

      throw error;
    }
  };

  const assignProductToDistribution = async (productId: string, distributionId: string) => {
    try {
      const { error } = await supabase
        .from('products')
        .update({ distribution_id: distributionId })
        .eq('id', productId);

      if (error) throw error;

      setProducts(prev => prev.map(p =>
        p.id === productId ? { ...p, distributionId } : p
      ));

      fetchDistributions();
    } catch (error) {
      throw error;
    }
  };

  const removeProductFromDistribution = async (productId: string) => {
    try {
      const { error } = await supabase
        .from('products')
        .update({ distribution_id: null })
        .eq('id', productId);

      if (error) throw error;

      setProducts(prev => prev.map(p =>
        p.id === productId ? { ...p, distributionId: null } : p
      ));

      fetchDistributions();
    } catch (error) {
      throw error;
    }
  };

  return (
    <AdminContext.Provider
      value={{
        salesmen,
        orders,
        stores,
        products,
        distributions,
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
        addDistribution,
        updateDistribution,
        toggleDistributionStatus,
        deleteDistribution,
        getDistributionUsers,
        assignUserToDistribution,
        removeUserFromDistribution,
        assignStoreToDistribution,
        removeStoreFromDistribution,
        assignProductToDistribution,
        removeProductFromDistribution,
        loadingStats,
        loadingOrders,
        loadingStores,
        loadingProducts,
        loadingSalesmen,
        loadingDistributions,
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
