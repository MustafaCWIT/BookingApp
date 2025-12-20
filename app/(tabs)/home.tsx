import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

type OrderStatus = 'draft' | 'pending' | 'approved';

interface Order {
  id: string;
  storeName: string;
  storeAddress: string;
  itemsCount: number;
  totalAmount: number;
  status: OrderStatus;
  date: string;
  time: string;
}

// Sample data - replace with actual data
const sampleOrders: Order[] = [
  { id: '1', storeName: 'Al-Madina Store', storeAddress: 'Main Market, Lahore', itemsCount: 12, totalAmount: 45600, status: 'draft', date: '20 Dec', time: '09:30 AM' },
  { id: '2', storeName: 'City Mart', storeAddress: 'DHA Phase 5', itemsCount: 8, totalAmount: 32400, status: 'pending', date: '20 Dec', time: '10:15 AM' },
  { id: '3', storeName: 'Super Save', storeAddress: 'Gulberg III', itemsCount: 15, totalAmount: 67800, status: 'approved', date: '20 Dec', time: '11:00 AM' },
  { id: '4', storeName: 'Khan Brothers', storeAddress: 'Model Town', itemsCount: 6, totalAmount: 21500, status: 'pending', date: '20 Dec', time: '11:45 AM' },
  { id: '5', storeName: 'Quick Shop', storeAddress: 'Johar Town', itemsCount: 10, totalAmount: 38900, status: 'draft', date: '20 Dec', time: '12:30 PM' },
  { id: '6', storeName: 'Family Mart', storeAddress: 'Bahria Town', itemsCount: 20, totalAmount: 89500, status: 'approved', date: '20 Dec', time: '02:00 PM' },
];

const statusConfig = {
  draft: { color: '#ff9800', bg: '#fff3e0', icon: 'document-text', label: 'Draft' },
  pending: { color: '#2196f3', bg: '#e3f2fd', icon: 'time', label: 'Pending' },
  approved: { color: '#4caf50', bg: '#e8f5e9', icon: 'checkmark-circle', label: 'Approved' },
};

export default function HomeScreen({ salesmanId = 'SM-001', salesmanName = 'Ahmed Khan' }: { salesmanId?: string; salesmanName?: string }) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<'all' | OrderStatus>('all');

  const filteredOrders = activeTab === 'all' 
    ? sampleOrders 
    : sampleOrders.filter(order => order.status === activeTab);

  const stats = {
    draft: sampleOrders.filter(o => o.status === 'draft').length,
    pending: sampleOrders.filter(o => o.status === 'pending').length,
    approved: sampleOrders.filter(o => o.status === 'approved').length,
    total: sampleOrders.reduce((sum, o) => sum + o.totalAmount, 0),
  };

  const formatCurrency = (amount: number) => {
    return `Rs ${amount.toLocaleString()}`;
  };

  const renderStatCard = (
    icon: string,
    label: string,
    value: string | number,
    colors: [string, string],
    iconBg: string
  ) => (
    <LinearGradient colors={colors} style={styles.statCard} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <View style={[styles.statIconContainer, { backgroundColor: iconBg }]}>
        <Ionicons name={icon as any} size={20} color="#fff" />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </LinearGradient>
  );

  const renderOrderCard = ({ item }: { item: Order }) => {
    const config = statusConfig[item.status];
    return (
      <TouchableOpacity style={styles.orderCard} activeOpacity={0.7}>
        <View style={styles.orderHeader}>
          <View style={styles.storeInfo}>
            <View style={styles.storeIconContainer}>
              <Ionicons name="storefront" size={22} color="#1a73e8" />
            </View>
            <View style={styles.storeDetails}>
              <Text style={styles.storeName}>{item.storeName}</Text>
              <View style={styles.addressRow}>
                <Ionicons name="location-outline" size={12} color="#888" />
                <Text style={styles.storeAddress}>{item.storeAddress}</Text>
              </View>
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
            <Text style={styles.detailText}>{item.itemsCount} Items</Text>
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

        <View style={styles.orderFooter}>
          <Text style={styles.totalLabel}>Total Amount</Text>
          <Text style={styles.totalAmount}>{formatCurrency(item.totalAmount)}</Text>
        </View>

        <View style={styles.cardActions}>
          {item.status === 'draft' && (
            <TouchableOpacity style={styles.actionBtn}>
              <Ionicons name="create-outline" size={18} color="#1a73e8" />
              <Text style={styles.actionText}>Edit</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.actionBtn}>
            <Ionicons name="eye-outline" size={18} color="#666" />
            <Text style={[styles.actionText, { color: '#666' }]}>View</Text>
          </TouchableOpacity>
          {item.status === 'draft' && (
            <TouchableOpacity style={[styles.actionBtn, styles.submitBtn]}>
              <Ionicons name="send" size={16} color="#fff" />
              <Text style={[styles.actionText, { color: '#fff' }]}>Submit</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const tabs = [
    { key: 'all', label: 'All', count: sampleOrders.length },
    { key: 'draft', label: 'Draft', count: stats.draft },
    { key: 'pending', label: 'Pending', count: stats.pending },
    { key: 'approved', label: 'Approved', count: stats.approved },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a73e8" translucent={false} />
      
      {/* Header */}
      <LinearGradient colors={['#1a73e8', '#0d47a1']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerTop}>
          <View style={styles.userInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{salesmanName.charAt(0)}</Text>
            </View>
            <View>
              <Text style={styles.greeting}>Welcome back,</Text>
              <Text style={styles.userName}>{salesmanName}</Text>
              <Text style={styles.userId}>ID: {salesmanId}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.headerBtn}>
              <Ionicons name="notifications-outline" size={24} color="#fff" />
              <View style={styles.notifBadge} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerBtn}>
              <Ionicons name="settings-outline" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsContainer}>
          {renderStatCard('document-text', 'Draft', stats.draft, ['#fff', '#fff'], '#ff9800')}
          {renderStatCard('time', 'Pending', stats.pending, ['#fff', '#fff'], '#2196f3')}
          {renderStatCard('checkmark-circle', 'Approved', stats.approved, ['#fff', '#fff'], '#4caf50')}
        </View>

        {/* Today's Total */}
        <View style={styles.todayTotal}>
          <View style={styles.todayTotalLeft}>
            <Ionicons name="wallet-outline" size={20} color="rgba(255,255,255,0.9)" />
            <Text style={styles.todayTotalLabel}>Today's Total Sales</Text>
          </View>
          <Text style={styles.todayTotalValue}>{formatCurrency(stats.total)}</Text>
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

      {/* Orders List */}
      <FlatList
        data={filteredOrders}
        renderItem={renderOrderCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.ordersList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="document-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No orders found</Text>
          </View>
        }
      />

      {/* FAB - New Order */}
      <TouchableOpacity style={styles.fab} activeOpacity={0.8}>
        <LinearGradient colors={['#1a73e8', '#0d47a1']} style={styles.fabGradient}>
          <Ionicons name="add" size={28} color="#fff" />
        </LinearGradient>
      </TouchableOpacity>
    </View>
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
    padding: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  statIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 24,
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
    padding: 14,
    marginTop: 16,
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
    fontSize: 20,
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  activeTab: {
    backgroundColor: '#1a73e8',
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
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  storeDetails: {
    flex: 1,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  storeAddress: {
    fontSize: 12,
    color: '#888',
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
    marginVertical: 14,
  },
  orderDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 12,
    color: '#666',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  totalLabel: {
    fontSize: 13,
    color: '#666',
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1a73e8',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 14,
    gap: 12,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#f5f7fa',
    gap: 6,
  },
  submitBtn: {
    backgroundColor: '#1a73e8',
  },
  actionText: {
    fontSize: 12,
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
});