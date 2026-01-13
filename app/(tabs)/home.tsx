import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  Dimensions,
  Modal,
  ScrollView,
  Alert,
  Image,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useNavigation } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useOrders, OrderStatus, Order } from '../../contexts/OrdersContext';
import { useCart, Product } from '../../contexts/CartContext';
import { useDistributions } from '../../contexts/DistributionsContext';
import * as Location from 'expo-location';
import { isWithinRadius, formatDistance, calculateDistance } from '../../utils/locationUtils';
import { useStores, Store } from '../../contexts/StoresContext';
import { useProducts } from '../../contexts/ProductsContext';
import { StoreImage } from '../../components/StoreImage';
import { DistributionSelector, DistributionBadge } from '../../components/DistributionSelector';

const { width } = Dimensions.get('window');

// Store interface is imported from StoresContext
// Products are fetched from ProductsContext

// Default status config for unknown statuses
const defaultStatusConfig = { color: '#757575', bg: '#f5f5f5', icon: 'ellipse-outline', label: 'Unknown' };

const statusConfig: Record<string, { color: string; bg: string; icon: string; label: string }> = {
  draft: { color: '#ff9800', bg: '#fff3e0', icon: 'document-text', label: 'Draft' },
  pending: { color: '#2196f3', bg: '#e3f2fd', icon: 'time', label: 'Pending' },
  approved: { color: '#4caf50', bg: '#e8f5e9', icon: 'checkmark-circle', label: 'Approved' },
  rejected: { color: '#f44336', bg: '#ffebee', icon: 'close-circle', label: 'Rejected' },
  exported: { color: '#9c27b0', bg: '#f3e5f5', icon: 'file-tray-full', label: 'Exported' },
  processing: { color: '#00bcd4', bg: '#e0f7fa', icon: 'sync', label: 'Processing' },
  shipped: { color: '#3f51b5', bg: '#e8eaf6', icon: 'airplane', label: 'Shipped' },
  delivered: { color: '#009688', bg: '#e0f2f1', icon: 'checkmark-done-circle', label: 'Delivered' },
  cancelled: { color: '#795548', bg: '#efebe9', icon: 'ban', label: 'Cancelled' },
  on_hold: { color: '#607d8b', bg: '#eceff1', icon: 'pause-circle', label: 'On Hold' },
  returned: { color: '#e91e63', bg: '#fce4ec', icon: 'return-down-back', label: 'Returned' },
  refunded: { color: '#673ab7', bg: '#ede7f6', icon: 'cash', label: 'Refunded' },
  completed: { color: '#4caf50', bg: '#e8f5e9', icon: 'checkmark-done', label: 'Completed' },
  failed: { color: '#f44336', bg: '#ffebee', icon: 'alert-circle', label: 'Failed' },
  confirmed: { color: '#8bc34a', bg: '#f1f8e9', icon: 'checkmark-circle-outline', label: 'Confirmed' },
};

// Helper function to get status config with fallback
const getStatusConfig = (status: string) => {
  if (status && statusConfig[status]) {
    return statusConfig[status];
  }
  // Return default with the actual status as label if it exists
  return { ...defaultStatusConfig, label: status || 'Unknown' };
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const navigation = useNavigation();
  const { salesmanId, salesmanName } = useAuth();
  const { products, loading: productsLoading } = useProducts();
  const { distributions, selectedDistribution, selectDistribution, loading: distsLoading } = useDistributions();
  const { orders, loading: ordersLoading, getOrdersByStatus, getOrderStats, updateOrder, deleteOrder, refreshOrders } = useOrders();
  const { getAllStores, loading: storesLoading } = useStores();
  const { clearCart, addToCart, cart, updateCartItem, removeFromCart, getCartTotal } = useCart();

  const loading = ordersLoading || productsLoading || storesLoading || distsLoading;
  const stores = getAllStores();
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [cartModalVisible, setCartModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [isCheckingLocation, setIsCheckingLocation] = useState(false);
  const [distributionModalVisible, setDistributionModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshOrders();
    } finally {
      setRefreshing(false);
    }
  };

  // Hide bottom tab bar when modals are open
  useEffect(() => {
    const isModalOpen = viewModalVisible || cartModalVisible;
    navigation.setOptions({
      tabBarStyle: isModalOpen
        ? { display: 'none' }
        : {
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#e8ecf4',
          height: 70,
          paddingBottom: 12,
          paddingTop: 8,
        },
    });
  }, [viewModalVisible, cartModalVisible, navigation]);

  // Get today's date in YYYY-MM-DD format for comparison
  const getTodayDateString = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  // Filter orders to show only today's orders
  const filterTodayOrders = (ordersList: Order[]) => {
    const todayStr = getTodayDateString();
    return ordersList.filter(order => {
      // Extract date part from createdAt (ISO string format: YYYY-MM-DDTHH:mm:ss)
      const orderDateStr = order.createdAt?.split('T')[0];
      return orderDateStr === todayStr;
    });
  };

  const allOrdersFromContext = getOrdersByStatus('all');
  const todayAllOrders = filterTodayOrders(allOrdersFromContext);

  const filteredOrdersFromContext = getOrdersByStatus(activeTab);
  const filteredOrders = filterTodayOrders(filteredOrdersFromContext);
  const allOrders = todayAllOrders;

  // Calculate stats for today's orders only
  const stats = {
    draft: todayAllOrders.filter(o => o.status === 'draft').length,
    pending: todayAllOrders.filter(o => o.status === 'pending').length,
    approved: todayAllOrders.filter(o => o.status === 'approved').length,
    rejected: todayAllOrders.filter(o => o.status === 'rejected').length,
    exported: todayAllOrders.filter(o => o.status === 'exported').length,
    total: todayAllOrders.reduce((sum, o) => sum + o.totalAmount, 0),
  };

  // Filter orders by search query
  const searchFilteredOrders = searchQuery.trim()
    ? filteredOrders.filter(order => {
      const query = searchQuery.trim().toLowerCase();
      return (
        order.storeName.toLowerCase().includes(query) ||
        order.storeAddress.toLowerCase().includes(query) ||
        order.id.toLowerCase().includes(query) ||
        order.items.some(item =>
          item.productName.toLowerCase().includes(query) ||
          item.productCode.toLowerCase().includes(query)
        )
      );
    })
    : filteredOrders;

  // Convert Order to display format with itemsCount
  const displayOrders = searchFilteredOrders.map(order => {
    // Calculate a stable numeric ID based on the order's position in the original orders list
    // Since orders are sorted by date DESC, the oldest order (at the end) is #1
    const originalIndex = orders.findIndex(o => o.id === order.id);
    const numericId = originalIndex !== -1 ? orders.length - originalIndex : 0;

    return {
      ...order,
      itemsCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      numericId: numericId,
    };
  });

  const formatCurrency = (amount: number) => {
    return `Rs ${amount.toLocaleString()}`;
  };

  // Format orderDate (YYYY-MM-DD) to readable format
  const formatOrderDate = (orderDate: string) => {
    if (!orderDate) return 'N/A';
    const date = new Date(orderDate + 'T00:00:00'); // Add time to avoid timezone issues
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const handleViewOrder = (order: Order) => {
    setSelectedOrder(order);
    setViewModalVisible(true);
  };

  const handleEditOrder = (order: Order) => {
    // Find the store from the order
    const store = stores.find((s: Store) => s.name === order.storeName && s.address === order.storeAddress);

    if (!store) {
      Alert.alert('Error', 'Store not found. Cannot edit this order.');
      return;
    }

    // Clear cart and set selected store
    clearCart();
    setSelectedStore(store);

    // Add order items to cart
    order.items.forEach(item => {
      const product = products.find((p: Product) => p.code === item.productCode);
      if (product) {
        // Add product with the correct quantity
        addToCart(product, item.quantity);
      }
    });

    // Set editing order ID and open cart modal
    setEditingOrderId(order.id);
    setCartModalVisible(true);
  };

  const updateCart = (product: Product, delta: number) => {
    const currentQuantity = cart.find(item => item.product.id === product.id)?.quantity || 0;
    const newQuantity = currentQuantity + delta;

    if (newQuantity <= 0) {
      // If editing an order and this is the last item, prevent deletion
      if (editingOrderId && cart.length === 1) {
        Alert.alert(
          'Cannot Delete Last Item',
          'An order must have at least one item. If you want to delete this order, please use the delete button on the order card.',
          [{ text: 'OK' }]
        );
        return;
      }
      removeFromCart(product.id);
    } else if (currentQuantity === 0 && delta > 0) {
      addToCart(product, delta);
    } else {
      updateCartItem(product.id, newQuantity);
    }
  };

  const handleDeleteCartItem = (productId: string) => {
    // If editing an order and this is the last item, prevent deletion
    if (editingOrderId && cart.length === 1) {
      Alert.alert(
        'Cannot Delete Last Item',
        'An order must have at least one item. If you want to delete this order, please use the delete button on the order card.',
        [{ text: 'OK' }]
      );
      return;
    }
    removeFromCart(productId);
  };

  const performOrderUpdate = async () => {
    const orderItems = cart.map(item => ({
      productName: item.product.name,
      productCode: item.product.code,
      price: item.product.price,
      quantity: item.quantity,
      lineTotal: item.product.price * item.quantity,
    }));

    // Update the existing order
    updateOrder(editingOrderId!, {
      storeName: selectedStore!.name,
      storeAddress: selectedStore!.address,
      items: orderItems,
      totalAmount: getCartTotal(),
    });

    // Clear editing state and close modal
    setEditingOrderId(null);
    setCartModalVisible(false);
    clearCart();
    setSelectedStore(null);

    Alert.alert('Success', 'Order updated successfully!');
  };

  const handleConfirmEditOrder = async () => {
    if (!selectedStore || cart.length === 0) {
      Alert.alert('Error', 'Please ensure store is selected and cart has items.');
      return;
    }

    if (!editingOrderId) {
      Alert.alert('Error', 'No order to update.');
      return;
    }

    setIsCheckingLocation(true);

    try {
      // Request location permissions
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Location Unavailable',
          'Location permission not granted. Do you want to update the order without location verification?',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => setIsCheckingLocation(false) },
            {
              text: 'Update Anyway',
              onPress: async () => {
                try {
                  await performOrderUpdate();
                } catch (error) {
                  Alert.alert('Error', 'Failed to update order. Please try again.');
                } finally {
                  setIsCheckingLocation(false);
                }
              }
            },
          ]
        );
        return;
      }

      // Check if location services are enabled
      const isLocationEnabled = await Location.hasServicesEnabledAsync();
      if (!isLocationEnabled) {
        Alert.alert(
          'Location Services Disabled',
          'Location services are disabled. Do you want to update the order without location verification?',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => setIsCheckingLocation(false) },
            {
              text: 'Update Anyway',
              onPress: async () => {
                try {
                  await performOrderUpdate();
                } catch (error) {
                  Alert.alert('Error', 'Failed to update order. Please try again.');
                } finally {
                  setIsCheckingLocation(false);
                }
              }
            },
          ]
        );
        return;
      }

      // Get current location
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const userLat = location.coords.latitude;
      const userLon = location.coords.longitude;
      const storeLat = selectedStore.latitude;
      const storeLon = selectedStore.longitude;

      // Check if user is within 100 meters of the store (geofence radius)
      const GEOFENCE_RADIUS_METERS = 100;
      const isWithinGeofence = isWithinRadius(
        userLat,
        userLon,
        storeLat,
        storeLon,
        GEOFENCE_RADIUS_METERS
      );

      if (!isWithinGeofence) {
        const distanceMeters = calculateDistance(userLat, userLon, storeLat, storeLon);
        const distance = formatDistance(distanceMeters);
        Alert.alert(
          'Location Mismatch',
          `You are approximately ${distance} away from ${selectedStore.name}. Do you still want to update the order?`,
          [
            { text: 'Cancel', style: 'cancel', onPress: () => setIsCheckingLocation(false) },
            {
              text: 'Update Anyway',
              onPress: async () => {
                try {
                  await performOrderUpdate();
                } catch (error) {
                  Alert.alert('Error', 'Failed to update order. Please try again.');
                } finally {
                  setIsCheckingLocation(false);
                }
              }
            },
          ]
        );
        return;
      }

      // Location verified - proceed with order update
      await performOrderUpdate();
    } catch (error: any) {
      // Show update anyway option for any location-related error
      Alert.alert(
        'Location Error',
        'Unable to verify your location. Do you want to update the order without location verification?',
        [
          { text: 'Cancel', style: 'cancel', onPress: () => setIsCheckingLocation(false) },
          {
            text: 'Update Anyway',
            onPress: async () => {
              try {
                await performOrderUpdate();
              } catch (updateError) {
                Alert.alert('Error', 'Failed to update order. Please try again.');
              } finally {
                setIsCheckingLocation(false);
              }
            }
          },
        ]
      );
      return;
    } finally {
      setIsCheckingLocation(false);
    }
  };

  const handleSubmitOrder = (orderId: string) => {
    Alert.alert(
      'Submit Order',
      'Are you sure you want to submit this order?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Submit',
          onPress: () => {
            updateOrder(orderId, { status: 'pending' });
            Alert.alert('Success', 'Order submitted successfully!');
          },
        },
      ]
    );
  };

  const handleResubmitOrder = (orderId: string) => {
    Alert.alert(
      'Resubmit Order',
      'Are you sure you want to resubmit this rejected order for approval?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Resubmit',
          onPress: () => {
            updateOrder(orderId, { status: 'pending' });
            Alert.alert('Success', 'Order resubmitted for approval!');
          },
        },
      ]
    );
  };

  const handleDeleteOrder = (orderId: string) => {
    Alert.alert(
      'Delete Order',
      'Are you sure you want to delete this order? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteOrder(orderId);
            Alert.alert('Success', 'Order deleted successfully!');
          },
        },
      ]
    );
  };


  const renderOrderCard = ({ item }: { item: Order & { itemsCount: number; numericId: number } }) => {
    const config = getStatusConfig(item.status);
    // Find store to get image
    const store = stores.find(s => s.name === item.storeName && s.address === item.storeAddress);
    // Find distribution name
    const distribution = distributions.find((d: any) => d.id === item.distributionId);

    return (
      <TouchableOpacity
        style={styles.orderCard}
        activeOpacity={0.7}
        onPress={() => handleViewOrder(item)}
      >
        <View style={styles.orderHeader}>
          <View style={styles.storeInfo}>
            <View style={styles.storeIconContainer}>
              {store?.imageUrl ? (
                <StoreImage uri={store.imageUrl} style={styles.storeIconImage} />
              ) : (
                <Ionicons name="storefront" size={18} color="#1a73e8" />
              )}
            </View>
            <View style={styles.storeDetails}>
              <View style={styles.storeHeaderRow}>
                <Text style={styles.storeName} numberOfLines={1}>{item.storeName}</Text>
                <View style={[styles.statusBadgeSmall, { backgroundColor: config.bg }]}>
                  <Text style={[styles.statusTextSmall, { color: config.color }]}>{config.label}</Text>
                </View>
              </View>
              <View style={styles.addressRow}>
                <Ionicons name="location-outline" size={10} color="#888" />
                <Text style={styles.storeAddress} numberOfLines={1}>{item.storeAddress}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.orderMetaRow}>
          <View style={styles.orderIdBadge}>
            <Text style={styles.orderIdText}>Order #{item.numericId}</Text>
          </View>
          {distribution && (
            <View style={styles.distBadge}>
              <Ionicons name="business" size={10} color="#666" />
              <Text style={styles.distText}>{distribution.name}</Text>
            </View>
          )}
        </View>

        <View style={styles.orderDetailsSmall}>
          <View style={styles.detailItemSmall}>
            <Ionicons name="cube-outline" size={12} color="#666" />
            <Text style={styles.detailTextSmallContent}>{item.itemsCount} Items</Text>
          </View>
          <View style={styles.detailItemSmall}>
            <Ionicons name="calendar-outline" size={12} color="#666" />
            <Text style={styles.detailTextSmallContent}>{formatOrderDate(item.orderDate)}</Text>
          </View>
          <View style={styles.priceContainer}>
            <Text style={styles.totalAmountSmall}>{formatCurrency(item.totalAmount)}</Text>
          </View>
        </View>

        {/* Location verification warning */}
        {!item.locationVerified && (
          <View style={styles.locationWarningSmall}>
            <Ionicons name="warning" size={12} color="#ff9800" />
            <Text style={styles.locationWarningTextSmall}>Not verified at store location</Text>
          </View>
        )}

        <View style={styles.cardActionsSmall}>
          {(item.status === 'draft' || item.status === 'rejected') && (
            <TouchableOpacity
              style={[styles.miniActionBtn, { backgroundColor: '#e3f2fd' }]}
              onPress={() => handleEditOrder(item)}
            >
              <Ionicons name="create-outline" size={16} color="#1a73e8" />
              <Text style={styles.miniActionText}>Edit</Text>
            </TouchableOpacity>
          )}
          {item.status === 'draft' && (
            <TouchableOpacity
              style={[styles.miniActionBtn, { backgroundColor: '#1a73e8' }]}
              onPress={() => handleSubmitOrder(item.id)}
            >
              <Ionicons name="checkmark-circle" size={16} color="#fff" />
              <Text style={[styles.miniActionText, { color: '#fff' }]}>Submit</Text>
            </TouchableOpacity>
          )}
          {item.status === 'rejected' && (
            <TouchableOpacity
              style={[styles.miniActionBtn, { backgroundColor: '#ff9800' }]}
              onPress={() => handleResubmitOrder(item.id)}
            >
              <Ionicons name="refresh" size={16} color="#fff" />
              <Text style={[styles.miniActionText, { color: '#fff' }]}>Resubmit</Text>
            </TouchableOpacity>
          )}
          {(item.status === 'draft' || item.status === 'rejected') && (
            <TouchableOpacity
              style={[styles.miniActionBtn, { backgroundColor: '#ffebee' }]}
              onPress={() => handleDeleteOrder(item.id)}
            >
              <Ionicons name="trash-outline" size={16} color="#ff5252" />
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // Dynamic tabs - only show statuses that have orders
  const tabs = useMemo(() => {
    const allTabs = [
      { key: 'all', label: 'All', count: allOrders.length },
      { key: 'draft', label: 'Draft', count: stats.draft },
      { key: 'pending', label: 'Pending', count: stats.pending },
      { key: 'approved', label: 'Approved', count: stats.approved },
      { key: 'rejected', label: 'Rejected', count: stats.rejected },
      { key: 'exported', label: 'Exported', count: (stats as any).exported || 0 },
    ];
    // Always show 'All', filter others with zero count
    return allTabs.filter(tab => tab.key === 'all' || tab.count > 0);
  }, [allOrders.length, stats]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <StatusBar barStyle="light-content" backgroundColor="#1a73e8" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#1a73e8', '#0d47a1']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerTop}>
          <View style={styles.userInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(salesmanName || 'U').charAt(0)}</Text>
            </View>
            <View>
              <Text style={styles.greeting}>Welcome back,</Text>
              <Text style={styles.userName}>{salesmanName || 'User'}</Text>
              <Text style={styles.userId}>ID: {salesmanId || 'N/A'}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            {/* <TouchableOpacity style={styles.headerBtn}>
              <Ionicons name="notifications-outline" size={24} color="#fff" />
              <View style={styles.notifBadge} />
            </TouchableOpacity> */}
            <TouchableOpacity
              style={styles.headerBtn}
              onPress={() => router.push('/settings')}
            >
              <Ionicons name="settings-outline" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Stats Row */}

        {/* Distribution Badge */}
        <DistributionBadge onPress={() => setDistributionModalVisible(true)} />

        {/* Stats Row and Today's Total Removed */}
      </LinearGradient>

      {/* Tabs */}
      <View style={styles.tabsWrapper}>
        <FlatList
          horizontal
          data={tabs}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
          keyExtractor={(item) => item.key}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.tab, activeTab === item.key && styles.activeTab]}
              onPress={() => setActiveTab(item.key as any)}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, activeTab === item.key && styles.activeTabText]}>
                {item.label}
              </Text>
              <View style={[styles.tabBadge, activeTab === item.key && styles.activeTabBadge]}>
                <Text style={[styles.tabBadgeText, activeTab === item.key && styles.activeTabBadgeText]}>
                  {item.count}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search orders by store, address, ID, or product..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={(text) => setSearchQuery(text)}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.trim().length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={styles.searchClearBtn}
            >
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Orders List */}
      <FlatList
        data={displayOrders}
        renderItem={renderOrderCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.ordersList}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing || loading}
            onRefresh={onRefresh}
            colors={['#1a73e8']}
            tintColor="#1a73e8"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="document-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No orders found</Text>
          </View>
        }
      />

      {/* FAB - New Order */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.8}
        onPress={() => {
          // Clear cart and selected store before navigating to products screen
          clearCart();
          setSelectedStore(null);
          router.push('/(tabs)/products');
        }}
      >
        <LinearGradient colors={['#1a73e8', '#0d47a1']} style={styles.fabGradient}>
          <Ionicons name="add" size={28} color="#fff" />
        </LinearGradient>
      </TouchableOpacity>

      {/* View Order Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={viewModalVisible}
        onRequestClose={() => setViewModalVisible(false)}
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainerWrapper}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Order Details</Text>
                <TouchableOpacity onPress={() => setViewModalVisible(false)}>
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>

              {selectedOrder && (
                <View style={styles.modalContentWrapper}>
                  <ScrollView
                    style={styles.modalScrollView}
                    contentContainerStyle={styles.modalScrollContent}
                    showsVerticalScrollIndicator={true}
                  >
                    {/* Store Info */}
                    <View style={styles.modalSection}>
                      <View style={styles.modalSectionHeader}>
                        <Ionicons name="storefront" size={20} color="#1a73e8" />
                        <Text style={styles.modalSectionTitle}>Store Information</Text>
                      </View>
                      <Text style={styles.modalText}>{selectedOrder.storeName}</Text>
                      <Text style={styles.modalSubtext}>{selectedOrder.storeAddress}</Text>
                    </View>

                    {/* Order Info */}
                    <View style={styles.modalSection}>
                      <View style={styles.modalSectionHeader}>
                        <Ionicons name="information-circle" size={20} color="#1a73e8" />
                        <Text style={styles.modalSectionTitle}>Order Information</Text>
                      </View>
                      <View style={styles.modalRow}>
                        <Text style={styles.modalLabel}>Order ID:</Text>
                        <Text style={styles.modalValue}>#{(selectedOrder as any).numericId || orders.length - orders.findIndex(o => o.id === selectedOrder.id)}</Text>
                      </View>
                      <View style={styles.modalRow}>
                        <Text style={styles.modalLabel}>Distribution:</Text>
                        <Text style={styles.modalValue}>
                          {distributions.find((d: any) => d.id === selectedOrder.distributionId)?.name || 'N/A'}
                        </Text>
                      </View>
                      <View style={styles.modalRow}>
                        <Text style={styles.modalLabel}>Date:</Text>
                        <Text style={styles.modalValue}>{selectedOrder.date}</Text>
                      </View>
                      <View style={styles.modalRow}>
                        <Text style={styles.modalLabel}>Time:</Text>
                        <Text style={styles.modalValue}>{selectedOrder.time}</Text>
                      </View>
                      <View style={styles.modalRow}>
                        <Text style={styles.modalLabel}>Status:</Text>
                        {(() => {
                          const config = getStatusConfig(selectedOrder.status);
                          return (
                            <View style={[styles.statusBadge, { backgroundColor: config.bg }]}>
                              <Text style={[styles.statusText, { color: config.color }]}>
                                {config.label}
                              </Text>
                            </View>
                          );
                        })()}
                      </View>
                    </View>

                    {/* Order Items */}
                    <View style={styles.modalSection}>
                      <View style={styles.modalSectionHeader}>
                        <Ionicons name="cube" size={20} color="#1a73e8" />
                        <Text style={styles.modalSectionTitle}>Order Items ({selectedOrder.items.length})</Text>
                      </View>
                      {selectedOrder.items.map((item, index) => (
                        <View key={index} style={styles.modalItemRow}>
                          <View style={styles.modalItemLeft}>
                            <Text style={styles.modalItemName}>{item.productName}</Text>
                            <Text style={styles.modalItemCode}>{item.productCode}</Text>
                          </View>
                          <View style={styles.modalItemRight}>
                            <Text style={styles.modalItemQty}>{item.quantity} × {formatCurrency(item.price)}</Text>
                            <Text style={styles.modalItemTotal}>{formatCurrency(item.lineTotal)}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </ScrollView>

                  {/* Total - Always Visible at Bottom */}
                  <View style={[styles.modalTotalSection, { paddingBottom: insets.bottom + 16 }]}>
                    <Text style={styles.modalTotalLabel}>Total Amount</Text>
                    <Text style={styles.modalTotalValue}>{formatCurrency(selectedOrder.totalAmount)}</Text>
                  </View>
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Cart Modal for Editing Order */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={cartModalVisible}
        onRequestClose={() => {
          setCartModalVisible(false);
          setEditingOrderId(null);
          clearCart();
          setSelectedStore(null);
        }}
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainerWrapper}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>Edit Order</Text>
                  {selectedStore && (
                    <Text style={styles.modalSubtext}>
                      {selectedStore.name} • {cart.reduce((sum, item) => sum + item.quantity, 0)} Items
                    </Text>
                  )}
                </View>
                <TouchableOpacity onPress={() => {
                  setCartModalVisible(false);
                  setEditingOrderId(null);
                  clearCart();
                  setSelectedStore(null);
                }}>
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>

              {cart.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons name="cart-outline" size={64} color="#ccc" />
                  <Text style={styles.emptyText}>Cart is empty</Text>
                </View>
              ) : (
                <View style={styles.modalContentWrapper}>
                  <FlatList
                    data={cart}
                    keyExtractor={(item) => item.product.id}
                    showsVerticalScrollIndicator={false}
                    style={styles.cartList}
                    contentContainerStyle={styles.cartListContent}
                    renderItem={({ item }) => (
                      <View style={styles.cartItem}>
                        <Image source={{ uri: item.product.image }} style={styles.cartItemImage} />
                        <View style={styles.cartItemInfo}>
                          <Text style={styles.cartItemName}>{item.product.name}</Text>
                          <Text style={styles.cartItemCode}>{item.product.code}</Text>
                          <Text style={styles.cartItemPrice}>
                            {formatCurrency(item.product.price)} × {item.quantity}
                          </Text>
                        </View>
                        <View style={styles.cartItemRight}>
                          <TouchableOpacity
                            style={styles.cartDeleteBtn}
                            onPress={() => handleDeleteCartItem(item.product.id)}
                          >
                            <Ionicons name="trash-outline" size={18} color="#ff5252" />
                          </TouchableOpacity>
                          <View style={styles.cartItemRightContent}>
                            <Text style={styles.cartItemTotal}>
                              {formatCurrency(item.product.price * item.quantity)}
                            </Text>
                            <View style={styles.cartQtyControl}>
                              <TouchableOpacity
                                style={styles.cartQtyBtn}
                                onPress={() => updateCart(item.product, -1)}
                              >
                                <Ionicons name="remove" size={16} color="#666" />
                              </TouchableOpacity>
                              <Text style={styles.cartQtyText}>{item.quantity}</Text>
                              <TouchableOpacity
                                style={styles.cartQtyBtn}
                                onPress={() => updateCart(item.product, 1)}
                              >
                                <Ionicons name="add" size={16} color="#666" />
                              </TouchableOpacity>
                            </View>
                          </View>
                        </View>
                      </View>
                    )}
                  />

                  <View style={[styles.cartFooter, { paddingBottom: insets.bottom + 16 }]}>
                    <View style={styles.cartTotalRow}>
                      <Text style={styles.cartTotalLabel}>Total:</Text>
                      <Text style={styles.cartTotalValue}>{formatCurrency(getCartTotal())}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.confirmBtn}
                      onPress={handleConfirmEditOrder}
                      disabled={isCheckingLocation}
                    >
                      <LinearGradient
                        colors={isCheckingLocation ? ['#9e9e9e', '#757575'] : ['#1a73e8', '#0d47a1']}
                        style={styles.confirmBtnGradient}
                      >
                        {isCheckingLocation ? (
                          <>
                            <ActivityIndicator size="small" color="#fff" />
                            <Text style={styles.confirmBtnText}>Verifying Location...</Text>
                          </>
                        ) : (
                          <>
                            <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                            <Text style={styles.confirmBtnText}>Update Order</Text>
                          </>
                        )}
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Distribution Selector Modal */}
      <DistributionSelector
        visible={distributionModalVisible}
        onClose={() => setDistributionModalVisible(false)}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingTop: 10,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
  },
  greeting: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  userId: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ff5252',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  statIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1a1a2e',
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
  todayTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    padding: 10,
    marginTop: 12,
  },
  todayTotalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  todayTotalLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
  },
  todayTotalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fff',
  },
  tabsWrapper: {
    marginTop: 16,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    gap: 10,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 25,
    backgroundColor: '#fff',
    gap: 6,
    borderWidth: 1,
    borderColor: '#e8ecf4',
  },
  activeTab: {
    backgroundColor: '#1a73e8',
    borderColor: '#1a73e8',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  activeTabText: {
    color: '#fff',
  },
  tabBadge: {
    backgroundColor: '#e8ecf4',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  activeTabBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#666',
  },
  activeTabBadgeText: {
    color: '#fff',
  },
  searchWrapper: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1a1a2e',
  },
  searchClearBtn: {
    padding: 4,
  },
  ordersList: {
    padding: 16,
    paddingBottom: 100,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f2f5',
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  storeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  storeIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    overflow: 'hidden',
  },
  storeIconImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  storeDetails: {
    flex: 1,
  },
  storeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  storeName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a2e',
    flex: 1,
  },
  statusBadgeSmall: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  statusTextSmall: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 3,
  },
  storeAddress: {
    fontSize: 11,
    color: '#888',
    flex: 1,
  },
  orderMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  orderIdBadge: {
    backgroundColor: '#f0f4f8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  orderIdText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1a73e8',
  },
  distBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f5f7fa',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  distText: {
    fontSize: 10,
    color: '#666',
    fontWeight: '500',
  },
  orderDetailsSmall: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  detailItemSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailTextSmallContent: {
    fontSize: 11,
    color: '#666',
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  totalAmountSmall: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1a73e8',
  },
  locationWarningSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3e0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
    gap: 5,
  },
  locationWarningTextSmall: {
    fontSize: 10,
    color: '#e65100',
    fontWeight: '500',
  },
  cardActionsSmall: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 10,
    gap: 6,
  },
  miniActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  miniActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1a73e8',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitBtn: {
    backgroundColor: '#1a73e8',
  },
  resubmitBtn: {
    backgroundColor: '#ff9800',
  },
  deleteBtn: {
    backgroundColor: '#ffebee',
  },
  actionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1a73e8',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 12,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    shadowColor: '#1a73e8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  fabGradient: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainerWrapper: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '90%',
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  modalContainer: {
    backgroundColor: '#fff',
    flex: 1,
    paddingTop: 20,
    display: 'flex',
    flexDirection: 'column',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e8ecf4',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalSection: {
    marginBottom: 24,
    flexShrink: 0,
  },
  modalSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  modalText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  modalSubtext: {
    fontSize: 14,
    color: '#666',
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalLabel: {
    fontSize: 14,
    color: '#666',
  },
  modalValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  modalItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalItemLeft: {
    flex: 1,
    marginRight: 12,
  },
  modalItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  modalItemCode: {
    fontSize: 12,
    color: '#888',
  },
  modalItemRight: {
    alignItems: 'flex-end',
  },
  modalItemQty: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  modalItemTotal: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1a73e8',
  },
  modalTotalSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    paddingHorizontal: 20,
    borderTopWidth: 2,
    borderTopColor: '#e8ecf4',
    marginTop: 8,
    flexShrink: 0,
    backgroundColor: '#fff',
  },
  modalTotalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  modalTotalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a73e8',
    paddingLeft: 8,
  },
  modalContentWrapper: {
    flex: 1,
    paddingTop: 20,
    minHeight: 0,
  },
  modalScrollView: {
    flex: 1,
    paddingHorizontal: 20,
    minHeight: 0,
  },
  modalScrollContent: {
    paddingBottom: 8,
    flexGrow: 1,
  },
  // Cart Modal Styles
  cartList: {
    flex: 1,
  },
  cartListContent: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  cartItem: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  cartItemImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  cartItemInfo: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  cartItemCode: {
    fontSize: 12,
    color: '#888',
    marginBottom: 4,
  },
  cartItemPrice: {
    fontSize: 13,
    color: '#666',
  },
  cartItemRight: {
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    gap: 8,
  },
  cartDeleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ffebee',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartItemRightContent: {
    alignItems: 'flex-end',
    gap: 8,
  },
  cartItemTotal: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a73e8',
    marginBottom: 8,
  },
  cartQtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f5f7fa',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  cartQtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartQtyText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a1a',
    minWidth: 20,
    textAlign: 'center',
  },
  cartFooter: {
    paddingTop: 16,
    paddingHorizontal: 20,
    borderTopWidth: 2,
    borderTopColor: '#e8ecf4',
    marginTop: 8,
    flexShrink: 0,
    backgroundColor: '#fff',
  },
  cartTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cartTotalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  cartTotalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a73e8',
  },
  confirmBtn: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  confirmBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  confirmBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});