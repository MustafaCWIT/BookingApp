import React, { useState, useMemo, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  TextInput,
  RefreshControl,
  Modal,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdmin, AdminOrder, OrderStatus } from '../../contexts/AdminContext';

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

// Delivery status configuration
const defaultDeliveryConfig = { color: '#757575', bg: '#f5f5f5', icon: 'cube-outline', label: 'Unknown' };

const deliveryStatusConfig: Record<string, { color: string; bg: string; icon: string; label: string }> = {
  pending: { color: '#ff9800', bg: '#fff3e0', icon: 'hourglass-outline', label: 'Pending' },
  
  out_for_delivery: { color: '#ff5722', bg: '#fbe9e7', icon: 'bicycle-outline', label: 'Out for Delivery' },
  delivered: { color: '#4caf50', bg: '#e8f5e9', icon: 'checkmark-done-circle', label: 'Delivered' },
  failed: { color: '#f44336', bg: '#ffebee', icon: 'close-circle-outline', label: 'Failed' },
  returned: { color: '#e91e63', bg: '#fce4ec', icon: 'return-down-back', label: 'Returned' },

};

// Helper function to get delivery status config with fallback
const getDeliveryStatusConfig = (status: string | null) => {
  if (status && deliveryStatusConfig[status]) {
    return deliveryStatusConfig[status];
  }
  if (!status) return null;
  // Return default with the actual status as label if it exists
  return { ...defaultDeliveryConfig, label: status };
};

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const { orders, salesmen, distributions, loading, loadingOrders, refreshData, approveOrder, rejectOrder, stats } = useAdmin();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string>('all');
  const [selectedSalesman, setSelectedSalesman] = useState<string | 'all'>('all');
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [salesmanModalVisible, setSalesmanModalVisible] = useState(false);
  const [salesmanSearchQuery, setSalesmanSearchQuery] = useState('');
  const [filterDistributionId, setFilterDistributionId] = useState<string>('all');
  const [distFilterModalVisible, setDistFilterModalVisible] = useState(false);
  const [filterDeliveryStatus, setFilterDeliveryStatus] = useState<string>('all');
  const [deliveryFilterModalVisible, setDeliveryFilterModalVisible] = useState(false);

  // Get selected salesman name for display
  const getSelectedSalesmanName = () => {
    if (selectedSalesman === 'all') return 'All Salesmen';
    const salesman = salesmen.find(s => s.salesmanId === selectedSalesman);
    return salesman ? salesman.salesmanName : 'All Salesmen';
  };

  // Filter salesmen by search query - memoized
  const filteredSalesmen = useMemo(() => {
    if (!salesmanSearchQuery.trim()) return salesmen;
    const query = salesmanSearchQuery.toLowerCase();
    return salesmen.filter(s =>
      s.salesmanName.toLowerCase().includes(query) ||
      s.salesmanId.toLowerCase().includes(query)
    );
  }, [salesmen, salesmanSearchQuery]);

  const formatCurrency = useCallback((amount: number) => {
    return `Rs ${amount.toLocaleString()}`;
  }, []);

  const handleApprove = useCallback(async (orderId: string) => {
    try {
      await approveOrder(orderId);
    } catch (error) {
      Alert.alert('Error', 'Failed to approve order');
    }
  }, [approveOrder]);

  const handleReject = useCallback(async (orderId: string) => {
    try {
      await rejectOrder(orderId);
    } catch (error) {
      Alert.alert('Error', 'Failed to reject order');
    }
  }, [rejectOrder]);

  // Memoized filtered orders
  const filteredOrders = useMemo(() => {
    let result = activeTab === 'all'
      ? orders
      : orders.filter(o => o.status === activeTab);

    // Filter by salesman
    if (selectedSalesman !== 'all') {
      result = result.filter(o => o.salesmanId === selectedSalesman);
    }

    // Filter by distribution
    if (filterDistributionId !== 'all') {
      result = result.filter(o => o.distributionId === filterDistributionId);
    }

    // Filter by delivery status
    if (filterDeliveryStatus !== 'all') {
      result = result.filter(o => o.deliveryStatus === filterDeliveryStatus);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      result = result.filter(o =>
        o.storeName.toLowerCase().includes(query) ||
        o.salesmanName.toLowerCase().includes(query) ||
        o.orderNumber.toLowerCase().includes(query)
      );
    }

    return result;
  }, [orders, activeTab, selectedSalesman, filterDistributionId, filterDeliveryStatus, searchQuery]);

  // Map status to stats property names for actual database counts
  const statsCountMap: Record<string, number> = useMemo(() => ({
    pending: stats.pendingOrders,
    approved: stats.approvedOrders,
    rejected: stats.rejectedOrders,
  }), [stats.pendingOrders, stats.approvedOrders, stats.rejectedOrders]);

  // All possible status tabs with their order
  const allStatusTabs = [
    'pending', 'approved', 'rejected', 'exported', 'processing',
    'shipped', 'delivered', 'completed', 'confirmed', 'cancelled',
    'on_hold', 'returned', 'refunded', 'failed', 'draft'
  ];

  // Build tabs dynamically - memoized
  const tabs = useMemo(() => [
    { key: 'all', label: 'All', count: stats.totalOrders },
    ...allStatusTabs
      .map(status => ({
        key: status,
        label: getStatusConfig(status).label,
        // Use actual stats count if available, otherwise count from loaded orders
        count: statsCountMap[status] ?? orders.filter(o => o.status === status).length,
      }))
      .filter(tab => tab.count > 0), // Only show tabs with orders
  ], [stats.totalOrders, statsCountMap, orders]);

  const renderOrderCard = useCallback(({ item }: { item: AdminOrder }) => {
    const config = getStatusConfig(item.status);
    const deliveryConfig = getDeliveryStatusConfig(item.deliveryStatus);

    return (
      <TouchableOpacity
        style={styles.orderCard}
        activeOpacity={0.7}
        onPress={() => {
          setSelectedOrder(item);
          setViewModalVisible(true);
        }}
      >
        <View style={styles.orderHeader}>
          <View style={styles.storeInfo}>
            <View style={styles.storeIconContainer}>
              <Ionicons name="storefront" size={20} color="#d32f2f" />
            </View>
            <View style={styles.storeDetails}>
              <View style={styles.storeNameRow}>
                <Text style={styles.storeName} numberOfLines={1}>{item.storeName}</Text>
                <Text style={styles.orderNoBadge}>#{item.orderNumber}</Text>
              </View>
              <Text style={styles.salesmanName}>by {item.salesmanName}</Text>
              {item.distributionId && (
                <View style={styles.distributionBadgeMini}>
                  <Ionicons name="business-outline" size={10} color="#00796b" />
                  <Text style={styles.distributionTextMini} numberOfLines={1}>
                    {distributions.find((d: any) => d.id === item.distributionId)?.name || 'Unknown'}
                  </Text>
                </View>
              )}
            </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: config.bg }]}>
            <Ionicons name={config.icon as any} size={12} color={config.color} />
            <Text style={[styles.statusText, { color: config.color }]}>{config.label}</Text>
          </View>
        </View>

        <View style={styles.orderDivider} />

        <View style={styles.orderDetails}>
          <View style={styles.detailItem}>
            <Ionicons name="cube-outline" size={16} color="#666" />
            <Text style={styles.detailText}>{item.items.length} Items</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="calendar-outline" size={16} color="#666" />
            <Text style={styles.detailText}>{item.date}</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="time-outline" size={16} color="#666" />
            <Text style={styles.detailText}>{item.time}</Text>
          </View>
        </View>

        {!item.locationVerified && (
          <View style={styles.locationWarning}>
            <Ionicons name="warning" size={14} color="#ff9800" />
            <Text style={styles.locationWarningText}>Not verified at store location</Text>
          </View>
        )}

        <View style={styles.orderFooter}>
          <View style={styles.footerLeft}>
            <Text style={styles.totalAmount}>{formatCurrency(item.totalAmount)}</Text>
            {deliveryConfig && (
              <View style={[styles.deliveryBadge, { backgroundColor: deliveryConfig.bg }]}>
                <Ionicons name={deliveryConfig.icon as any} size={12} color={deliveryConfig.color} />
                <Text style={[styles.deliveryText, { color: deliveryConfig.color }]}>{deliveryConfig.label}</Text>
              </View>
            )}
          </View>
          {item.status === 'pending' && (
            <View style={styles.actionBtns}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.rejectBtn]}
                onPress={() => handleReject(item.id)}
              >
                <Ionicons name="close" size={18} color="#f44336" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.approveBtn]}
                onPress={() => handleApprove(item.id)}
              >
                <Ionicons name="checkmark" size={18} color="#4caf50" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  }, [distributions, formatCurrency, handleApprove, handleReject]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Orders</Text>
          <Text style={styles.headerSubtitle}>{stats.totalOrders} Total Orders</Text>
        </View>
      </LinearGradient>

      {/* Order Status Tabs */}
      <View style={styles.tabsWrapper}>
        <FlatList
          horizontal
          data={tabs}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.tab, activeTab === item.key && styles.activeTab]}
              onPress={() => setActiveTab(item.key as any)}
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

      {/* Search and Filter */}
      <View style={styles.filterRow}>
        <View style={styles.filterControls}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color="#999" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search orders..."
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
            />
            {searchQuery.trim().length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#999" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={[styles.distFilterBtn, filterDistributionId !== 'all' && styles.distFilterBtnActive]}
            onPress={() => setDistFilterModalVisible(true)}
          >
            <Ionicons
              name="business"
              size={20}
              color={filterDistributionId !== 'all' ? '#fff' : '#d32f2f'}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.distFilterBtn, filterDeliveryStatus !== 'all' && styles.distFilterBtnActive]}
            onPress={() => setDeliveryFilterModalVisible(true)}
          >
            <Ionicons
              name="car"
              size={20}
              color={filterDeliveryStatus !== 'all' ? '#fff' : '#d32f2f'}
            />
          </TouchableOpacity>
        </View>

        {(filterDistributionId !== 'all' || filterDeliveryStatus !== 'all') && (
          <View style={styles.activeFiltersRow}>
            {filterDistributionId !== 'all' && (
              <View style={styles.activeFilterContainer}>
                <Text style={styles.activeFilterText}>
                  Distribution: <Text style={styles.activeFilterName}>
                    {distributions.find((d: any) => d.id === filterDistributionId)?.name || 'Unknown'}
                  </Text>
                </Text>
                <TouchableOpacity onPress={() => setFilterDistributionId('all')}>
                  <Ionicons name="close-circle" size={16} color="#d32f2f" />
                </TouchableOpacity>
              </View>
            )}
            {filterDeliveryStatus !== 'all' && (
              <View style={styles.activeFilterContainer}>
                <Text style={styles.activeFilterText}>
                  Delivery: <Text style={styles.activeFilterName}>
                    {getDeliveryStatusConfig(filterDeliveryStatus)?.label || filterDeliveryStatus}
                  </Text>
                </Text>
                <TouchableOpacity onPress={() => setFilterDeliveryStatus('all')}>
                  <Ionicons name="close-circle" size={16} color="#d32f2f" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Salesman Filter Dropdown */}
      <View style={styles.salesmanFilterWrapper}>
        <TouchableOpacity
          style={styles.salesmanDropdown}
          onPress={() => setSalesmanModalVisible(true)}
        >
          <View style={styles.salesmanDropdownLeft}>
            <Ionicons name="person" size={18} color="#d32f2f" />
            <Text style={styles.salesmanDropdownText}>{getSelectedSalesmanName()}</Text>
          </View>
          <Ionicons name="chevron-down" size={20} color="#666" />
        </TouchableOpacity>
        {selectedSalesman !== 'all' && (
          <TouchableOpacity
            style={styles.clearSalesmanBtn}
            onPress={() => setSelectedSalesman('all')}
          >
            <Ionicons name="close-circle" size={20} color="#999" />
          </TouchableOpacity>
        )}
      </View>

      {/* Orders List */}
      <FlatList
        data={filteredOrders}
        renderItem={renderOrderCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.ordersList, filteredOrders.length === 0 && styles.ordersListEmpty]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading && orders.length > 0} onRefresh={refreshData} colors={['#d32f2f']} />
        }
        ListEmptyComponent={
          loadingOrders ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color="#d32f2f" />
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={64} color="#ccc" />
              <Text style={styles.emptyText}>No orders found</Text>
            </View>
          )
        }
        // Performance optimizations
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        windowSize={5}
        initialNumToRender={8}
        updateCellsBatchingPeriod={50}
        getItemLayout={(data, index) => ({
          length: 200,
          offset: 200 * index,
          index,
        })}
      />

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
                <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
                  {/* Store Info */}
                  <View style={styles.modalSection}>
                    <View style={styles.modalSectionHeader}>
                      <Ionicons name="storefront" size={20} color="#d32f2f" />
                      <Text style={styles.modalSectionTitle}>Store Information</Text>
                    </View>
                    <Text style={styles.modalText}>{selectedOrder.storeName}</Text>
                    <Text style={styles.modalSubtext}>{selectedOrder.storeAddress}</Text>
                  </View>

                  {/* Salesman Info */}
                  <View style={styles.modalSection}>
                    <View style={styles.modalSectionHeader}>
                      <Ionicons name="person" size={20} color="#d32f2f" />
                      <Text style={styles.modalSectionTitle}>Salesman</Text>
                    </View>
                    <Text style={styles.modalText}>{selectedOrder.salesmanName}</Text>
                    <Text style={styles.modalSubtext}>ID: {selectedOrder.salesmanId}</Text>
                  </View>

                  {/* Order Info */}
                  <View style={styles.modalSection}>
                    <View style={styles.modalSectionHeader}>
                      <Ionicons name="information-circle" size={20} color="#d32f2f" />
                      <Text style={styles.modalSectionTitle}>Order Information</Text>
                    </View>
                    <View style={styles.modalRow}>
                      <Text style={styles.modalLabel}>Order #:</Text>
                      <Text style={styles.modalValue}>{selectedOrder.orderNumber}</Text>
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
                    {selectedOrder.deliveryStatus && (
                      <View style={styles.modalRow}>
                        <Text style={styles.modalLabel}>Delivery:</Text>
                        {(() => {
                          const deliveryConfig = getDeliveryStatusConfig(selectedOrder.deliveryStatus);
                          if (!deliveryConfig) return null;
                          return (
                            <View style={[styles.statusBadge, { backgroundColor: deliveryConfig.bg }]}>
                              <Ionicons name={deliveryConfig.icon as any} size={12} color={deliveryConfig.color} />
                              <Text style={[styles.statusText, { color: deliveryConfig.color }]}>
                                {deliveryConfig.label}
                              </Text>
                            </View>
                          );
                        })()}
                      </View>
                    )}
                    {selectedOrder.distributionId && (
                      <View style={styles.modalRow}>
                        <Text style={styles.modalLabel}>Distribution:</Text>
                        <Text style={styles.modalValue}>
                          {distributions.find((d: any) => d.id === selectedOrder.distributionId)?.name || 'Unknown'}
                        </Text>
                      </View>
                    )}
                    {!selectedOrder.locationVerified && (
                      <View style={styles.locationWarning}>
                        <Ionicons name="warning" size={14} color="#ff9800" />
                        <Text style={styles.locationWarningText}>Not verified at store location</Text>
                      </View>
                    )}
                  </View>

                  {/* Order Items */}
                  <View style={styles.modalSection}>
                    <View style={styles.modalSectionHeader}>
                      <Ionicons name="cube" size={20} color="#d32f2f" />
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

                  {/* Total */}
                  <View style={styles.modalTotalSection}>
                    <Text style={styles.modalTotalLabel}>Total Amount</Text>
                    <Text style={styles.modalTotalValue}>{formatCurrency(selectedOrder.totalAmount)}</Text>
                  </View>

                  {/* Action Buttons for Pending Orders */}
                  {selectedOrder.status === 'pending' && (
                    <View style={styles.modalActions}>
                      <TouchableOpacity
                        style={[styles.modalActionBtn, styles.modalRejectBtn]}
                        onPress={() => {
                          setViewModalVisible(false);
                          handleReject(selectedOrder.id);
                        }}
                      >
                        <Ionicons name="close" size={20} color="#fff" />
                        <Text style={styles.modalActionBtnText}>Reject</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.modalActionBtn, styles.modalApproveBtn]}
                        onPress={() => {
                          setViewModalVisible(false);
                          handleApprove(selectedOrder.id);
                        }}
                      >
                        <Ionicons name="checkmark" size={20} color="#fff" />
                        <Text style={styles.modalActionBtnText}>Approve</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </ScrollView>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Salesman Selection Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={salesmanModalVisible}
        onRequestClose={() => {
          setSalesmanModalVisible(false);
          setSalesmanSearchQuery('');
        }}
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.salesmanModalContainer}>
            <View style={styles.salesmanModalHeader}>
              <Text style={styles.salesmanModalTitle}>Select Salesman</Text>
              <TouchableOpacity onPress={() => {
                setSalesmanModalVisible(false);
                setSalesmanSearchQuery('');
              }}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            {/* Search Box */}
            <View style={styles.salesmanSearchBox}>
              <Ionicons name="search" size={18} color="#999" />
              <TextInput
                style={styles.salesmanSearchInput}
                placeholder="Search by name or ID..."
                placeholderTextColor="#999"
                value={salesmanSearchQuery}
                onChangeText={setSalesmanSearchQuery}
                autoCapitalize="none"
              />
              {salesmanSearchQuery.trim().length > 0 && (
                <TouchableOpacity onPress={() => setSalesmanSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color="#999" />
                </TouchableOpacity>
              )}
            </View>

            {/* Salesman List */}
            <FlatList
              data={[{ id: 'all', salesmanId: 'all', salesmanName: 'All Salesmen', orderCount: orders.length }, ...filteredSalesmen]}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.salesmanListContent}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.salesmanListItem,
                    selectedSalesman === item.salesmanId && styles.salesmanListItemActive
                  ]}
                  onPress={() => {
                    setSelectedSalesman(item.salesmanId);
                    setSalesmanModalVisible(false);
                    setSalesmanSearchQuery('');
                  }}
                >
                  <View style={styles.salesmanListItemLeft}>
                    <View style={[
                      styles.salesmanAvatar,
                      selectedSalesman === item.salesmanId && styles.salesmanAvatarActive
                    ]}>
                      <Text style={[
                        styles.salesmanAvatarText,
                        selectedSalesman === item.salesmanId && styles.salesmanAvatarTextActive
                      ]}>
                        {item.salesmanId === 'all' ? 'A' : item.salesmanName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.salesmanListItemInfo}>
                      <View style={styles.salesmanListItemRow}>
                        <Text style={[
                          styles.salesmanListItemName,
                          selectedSalesman === item.salesmanId && styles.salesmanListItemNameActive
                        ]} numberOfLines={1}>
                          {item.salesmanName}
                        </Text>
                        <View style={styles.salesmanOrderCountBadge}>
                          <Text style={styles.salesmanOrderCountText}>{item.orderCount} orders</Text>
                        </View>
                      </View>
                      {item.salesmanId !== 'all' && (
                        <Text style={styles.salesmanListItemId}>ID: {item.salesmanId}</Text>
                      )}
                    </View>
                  </View>
                  {selectedSalesman === item.salesmanId && (
                    <Ionicons name="checkmark-circle" size={24} color="#d32f2f" />
                  )}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={styles.salesmanEmptyState}>
                  <Ionicons name="person-outline" size={48} color="#ccc" />
                  <Text style={styles.salesmanEmptyText}>No salesmen found</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>

      {/* Distribution Filter Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={distFilterModalVisible}
        onRequestClose={() => setDistFilterModalVisible(false)}
        statusBarTranslucent={true}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setDistFilterModalVisible(false)}
        >
          <View style={styles.simpleModalContent}>
            <View style={styles.simpleModalHeader}>
              <Text style={styles.simpleModalTitle}>Filter by Distribution</Text>
              <TouchableOpacity onPress={() => setDistFilterModalVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 400 }}>
              <TouchableOpacity
                style={[styles.simpleModalListItem, filterDistributionId === 'all' && styles.simpleModalListItemActive]}
                onPress={() => {
                  setFilterDistributionId('all');
                  setDistFilterModalVisible(false);
                }}
              >
                <Text style={[styles.simpleModalItemText, filterDistributionId === 'all' && styles.simpleModalItemTextActive]}>
                  All Distributions
                </Text>
                {filterDistributionId === 'all' && <Ionicons name="checkmark" size={20} color="#d32f2f" />}
              </TouchableOpacity>
              {distributions.map(dist => (
                <TouchableOpacity
                  key={dist.id}
                  style={[styles.simpleModalListItem, filterDistributionId === dist.id && styles.simpleModalListItemActive]}
                  onPress={() => {
                    setFilterDistributionId(dist.id);
                    setDistFilterModalVisible(false);
                  }}
                >
                  <Text style={[styles.simpleModalItemText, filterDistributionId === dist.id && styles.simpleModalItemTextActive]}>
                    {dist.name}
                  </Text>
                  {filterDistributionId === dist.id && <Ionicons name="checkmark" size={20} color="#d32f2f" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Delivery Status Filter Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={deliveryFilterModalVisible}
        onRequestClose={() => setDeliveryFilterModalVisible(false)}
        statusBarTranslucent={true}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setDeliveryFilterModalVisible(false)}
        >
          <View style={styles.simpleModalContent}>
            <View style={styles.simpleModalHeader}>
              <Text style={styles.simpleModalTitle}>Filter by Delivery Status</Text>
              <TouchableOpacity onPress={() => setDeliveryFilterModalVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 400 }}>
              <TouchableOpacity
                style={[styles.simpleModalListItem, filterDeliveryStatus === 'all' && styles.simpleModalListItemActive]}
                onPress={() => {
                  setFilterDeliveryStatus('all');
                  setDeliveryFilterModalVisible(false);
                }}
              >
                <Text style={[styles.simpleModalItemText, filterDeliveryStatus === 'all' && styles.simpleModalItemTextActive]}>
                  All Delivery Statuses
                </Text>
                {filterDeliveryStatus === 'all' && <Ionicons name="checkmark" size={20} color="#d32f2f" />}
              </TouchableOpacity>
              {Object.entries(deliveryStatusConfig).map(([key, config]) => (
                <TouchableOpacity
                  key={key}
                  style={[styles.simpleModalListItem, filterDeliveryStatus === key && styles.simpleModalListItemActive]}
                  onPress={() => {
                    setFilterDeliveryStatus(key);
                    setDeliveryFilterModalVisible(false);
                  }}
                >
                  <View style={styles.deliveryFilterItemRow}>
                    <Ionicons name={config.icon as any} size={18} color={config.color} />
                    <Text style={[styles.simpleModalItemText, styles.deliveryFilterText, filterDeliveryStatus === key && styles.simpleModalItemTextActive]}>
                      {config.label}
                    </Text>
                  </View>
                  {filterDeliveryStatus === key && <Ionicons name="checkmark" size={20} color="#d32f2f" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 10,
  },
  headerContent: {
    marginTop: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  tabsWrapper: {
    backgroundColor: '#f5f7fa',
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e8ecf4',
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
    backgroundColor: '#d32f2f',
    borderColor: '#d32f2f',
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
  filterRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    gap: 10,
  },
  filterControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  distFilterBtn: {
    width: 44,
    height: 44,
    backgroundColor: '#fff',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  distFilterBtnActive: {
    backgroundColor: '#d32f2f',
  },
  activeFiltersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  deliveryFilterItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  deliveryFilterText: {
    flex: 1,
    flexShrink: 1,
  },
  activeFilterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 12,
    alignSelf: 'flex-start',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  activeFilterText: {
    fontSize: 13,
    color: '#666',
  },
  activeFilterName: {
    fontWeight: '700',
    color: '#d32f2f',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1a1a2e',
  },
  salesmanFilterWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  salesmanDropdown: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  salesmanDropdownLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  salesmanDropdownText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1a1a2e',
  },
  clearSalesmanBtn: {
    padding: 4,
  },
  // Salesman Modal Styles
  salesmanModalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '70%',
    paddingTop: 20,
  },
  salesmanModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e8ecf4',
  },
  salesmanModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  salesmanSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 8,
    gap: 10,
  },
  salesmanSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1a1a2e',
  },
  salesmanListContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  salesmanListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginTop: 8,
    backgroundColor: '#fff',
  },
  salesmanListItemActive: {
    backgroundColor: '#ffebee',
  },
  salesmanListItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  salesmanListItemInfo: {
    flex: 1,
  },
  salesmanListItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  salesmanOrderCountBadge: {
    backgroundColor: '#f5f7fa',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  salesmanOrderCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
  },
  salesmanAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  salesmanAvatarActive: {
    backgroundColor: '#d32f2f',
  },
  salesmanAvatarText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  salesmanAvatarTextActive: {
    color: '#fff',
  },
  salesmanListItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1a1a2e',
    flexShrink: 1,
  },
  salesmanListItemNameActive: {
    color: '#d32f2f',
  },
  salesmanListItemId: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  salesmanEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  salesmanEmptyText: {
    fontSize: 14,
    color: '#999',
    marginTop: 12,
  },
  ordersList: {
    padding: 16,
    paddingBottom: 100,
  },
  ordersListEmpty: {
    flexGrow: 1,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  storeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  storeIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#ffebee',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  storeDetails: {
    flex: 1,
  },
  storeName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
    flexShrink: 1,
  },
  salesmanName: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 4,
    flexShrink: 0,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  orderDivider: {
    height: 1,
    backgroundColor: '#f0f2f5',
    marginVertical: 12,
  },
  orderDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: 12,
    color: '#666',
  },
  locationWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3e0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginTop: 10,
    gap: 6,
  },
  locationWarningText: {
    fontSize: 11,
    color: '#e65100',
    fontWeight: '500',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: '#d32f2f',
  },
  deliveryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  deliveryText: {
    fontSize: 10,
    fontWeight: '600',
  },
  actionBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  approveBtn: {
    backgroundColor: '#e8f5e9',
  },
  rejectBtn: {
    backgroundColor: '#ffebee',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    minHeight: 300,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 12,
    textAlign: 'center',
    paddingHorizontal: 20,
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
    height: '94%',
    overflow: 'hidden',
  },
  modalContainer: {
    backgroundColor: '#fff',
    flex: 1,
    paddingTop: 20,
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
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalSection: {
    marginBottom: 24,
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
    color: '#d32f2f',
  },
  modalTotalSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderTopWidth: 2,
    borderTopColor: '#e8ecf4',
    marginTop: 8,
  },
  modalTotalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  modalTotalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#d32f2f',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 16,
    paddingBottom: 32,
  },
  modalActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  modalRejectBtn: {
    backgroundColor: '#f44336',
  },
  modalApproveBtn: {
    backgroundColor: '#4caf50',
  },
  modalActionBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  simpleModalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 20,
    width: '100%',
  },
  simpleModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  simpleModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  simpleModalListItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f9f9f9',
  },
  simpleModalListItemActive: {
    backgroundColor: '#fff5f5',
  },
  simpleModalItemText: {
    fontSize: 16,
    color: '#333',
  },
  simpleModalItemTextActive: {
    color: '#d32f2f',
    fontWeight: '600',
  },
  distributionBadgeMini: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e0f2f1',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 4,
    gap: 3,
    borderWidth: 1,
    borderColor: '#b2dfdb',
  },
  distributionTextMini: {
    fontSize: 9,
    color: '#00796b',
    fontWeight: '700',
  },
  storeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'nowrap',
  },
  orderNoBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#d32f2f',
    backgroundColor: '#ffebee',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 0,
  },
});
