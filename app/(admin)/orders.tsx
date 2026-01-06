import React, { useState } from 'react';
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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdmin, AdminOrder, OrderStatus } from '../../contexts/AdminContext';

const statusConfig = {
  draft: { color: '#ff9800', bg: '#fff3e0', icon: 'document-text', label: 'Draft' },
  pending: { color: '#2196f3', bg: '#e3f2fd', icon: 'time', label: 'Pending' },
  approved: { color: '#4caf50', bg: '#e8f5e9', icon: 'checkmark-circle', label: 'Approved' },
  rejected: { color: '#f44336', bg: '#ffebee', icon: 'close-circle', label: 'Rejected' },
};

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const { orders, salesmen, loading, refreshData, approveOrder, rejectOrder, getOrdersByStatus } = useAdmin();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<OrderStatus | 'all'>('all');
  const [selectedSalesman, setSelectedSalesman] = useState<string | 'all'>('all');
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);

  const formatCurrency = (amount: number) => {
    return `Rs ${amount.toLocaleString()}`;
  };

  const handleApprove = async (orderId: string) => {
    Alert.alert(
      'Approve Order',
      'Are you sure you want to approve this order?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            try {
              await approveOrder(orderId);
              Alert.alert('Success', 'Order approved successfully!');
            } catch (error) {
              Alert.alert('Error', 'Failed to approve order');
            }
          },
        },
      ]
    );
  };

  const handleReject = async (orderId: string) => {
    Alert.alert(
      'Reject Order',
      'Are you sure you want to reject this order?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            try {
              await rejectOrder(orderId);
              Alert.alert('Success', 'Order rejected');
            } catch (error) {
              Alert.alert('Error', 'Failed to reject order');
            }
          },
        },
      ]
    );
  };

  // Filter orders
  let filteredOrders = getOrdersByStatus(activeTab);

  // Filter by salesman
  if (selectedSalesman !== 'all') {
    filteredOrders = filteredOrders.filter(o => o.salesmanId === selectedSalesman);
  }

  // Filter by search query
  if (searchQuery.trim()) {
    const query = searchQuery.trim().toLowerCase();
    filteredOrders = filteredOrders.filter(o =>
      o.storeName.toLowerCase().includes(query) ||
      o.salesmanName.toLowerCase().includes(query) ||
      o.orderNumber.toLowerCase().includes(query)
    );
  }

  const tabs = [
    { key: 'all', label: 'All', count: orders.length },
    { key: 'pending', label: 'Pending', count: orders.filter(o => o.status === 'pending').length },
    { key: 'approved', label: 'Approved', count: orders.filter(o => o.status === 'approved').length },
    { key: 'rejected', label: 'Rejected', count: orders.filter(o => o.status === 'rejected').length },
  ];

  const renderOrderCard = ({ item }: { item: AdminOrder }) => {
    const config = statusConfig[item.status];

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
              <Text style={styles.storeName}>{item.storeName}</Text>
              <Text style={styles.salesmanName}>by {item.salesmanName}</Text>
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
          <Text style={styles.totalAmount}>{formatCurrency(item.totalAmount)}</Text>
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
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Orders</Text>
          <Text style={styles.headerSubtitle}>{orders.length} Total Orders</Text>
        </View>
      </LinearGradient>

      {/* Tabs */}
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
      </View>

      {/* Salesman Filter */}
      <View style={styles.salesmanFilterWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.salesmanFilterContent}>
          <TouchableOpacity
            style={[styles.salesmanChip, selectedSalesman === 'all' && styles.salesmanChipActive]}
            onPress={() => setSelectedSalesman('all')}
          >
            <Text style={[styles.salesmanChipText, selectedSalesman === 'all' && styles.salesmanChipTextActive]}>
              All Salesmen
            </Text>
          </TouchableOpacity>
          {salesmen.map(s => (
            <TouchableOpacity
              key={s.id}
              style={[styles.salesmanChip, selectedSalesman === s.salesmanId && styles.salesmanChipActive]}
              onPress={() => setSelectedSalesman(s.salesmanId)}
            >
              <Text style={[styles.salesmanChipText, selectedSalesman === s.salesmanId && styles.salesmanChipTextActive]}>
                {s.salesmanName}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Orders List */}
      <FlatList
        data={filteredOrders}
        renderItem={renderOrderCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.ordersList}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refreshData} colors={['#d32f2f']} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No orders found</Text>
          </View>
        }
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
                      <View style={[styles.statusBadge, { backgroundColor: statusConfig[selectedOrder.status].bg }]}>
                        <Text style={[styles.statusText, { color: statusConfig[selectedOrder.status].color }]}>
                          {statusConfig[selectedOrder.status].label}
                        </Text>
                      </View>
                    </View>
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  activeTab: {
    backgroundColor: '#d32f2f',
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
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1a1a2e',
  },
  salesmanFilterWrapper: {
    paddingTop: 12,
  },
  salesmanFilterContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  salesmanChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e8ecf4',
  },
  salesmanChipActive: {
    backgroundColor: '#d32f2f',
    borderColor: '#d32f2f',
  },
  salesmanChipText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  salesmanChipTextActive: {
    color: '#fff',
  },
  ordersList: {
    padding: 16,
    paddingBottom: 100,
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
  totalAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: '#d32f2f',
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
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 12,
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
    height: '85%',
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
});
