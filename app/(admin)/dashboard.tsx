import React, { useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  ScrollView,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useAdmin, AdminOrder } from '../../contexts/AdminContext';

export default function AdminDashboard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { salesmanName, salesmanId } = useAuth();
  const { stats, orders, loading, refreshData, approveOrder, rejectOrder } = useAdmin();



  const pendingOrders = useMemo(() =>
    orders.filter(o => o.status === 'pending').slice(0, 5),
    [orders]
  );

  const formatCurrency = useCallback((amount: number) => {
    return `Rs ${amount.toLocaleString()}`;
  }, []);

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

  const statCards = useMemo(() => [
    {
      label: 'Pending Orders',
      value: stats.pendingOrders,
      icon: 'time',
      color: '#ff9800',
      bg: '#fff3e0',
    },
    {
      label: 'Total Salesmen',
      value: stats.totalSalesmen,
      icon: 'people',
      color: '#2196f3',
      bg: '#e3f2fd',
    },
    {
      label: 'Total Revenue',
      value: formatCurrency(stats.totalRevenue),
      icon: 'cash',
      color: '#4caf50',
      bg: '#e8f5e9',
    },
    {
      label: 'Total Orders',
      value: stats.totalOrders,
      icon: 'receipt',
      color: '#9c27b0',
      bg: '#f3e5f5',
    },
  ], [stats, formatCurrency]);

  const renderPendingOrder = useCallback(({ item }: { item: AdminOrder }) => (
    <View style={styles.pendingCard}>
      <View style={styles.pendingHeader}>
        <View style={styles.pendingInfo}>
          <Text style={styles.pendingStore}>{item.storeName}</Text>
          <Text style={styles.pendingSalesman}>by {item.salesmanName}</Text>
        </View>
        <Text style={styles.pendingAmount}>{formatCurrency(item.totalAmount)}</Text>
      </View>
      <View style={styles.pendingDetails}>
        <View style={styles.pendingDetailItem}>
          <Ionicons name="cube-outline" size={14} color="#666" />
          <Text style={styles.pendingDetailText}>{item.items.length} items</Text>
        </View>
        <View style={styles.pendingDetailItem}>
          <Ionicons name="calendar-outline" size={14} color="#666" />
          <Text style={styles.pendingDetailText}>{item.date}</Text>
        </View>
        {!item.locationVerified && (
          <View style={styles.locationWarningSmall}>
            <Ionicons name="warning" size={12} color="#ff9800" />
          </View>
        )}
      </View>
      <View style={styles.pendingActions}>
        <TouchableOpacity
          style={[styles.actionBtnSmall, styles.rejectBtn]}
          onPress={() => handleReject(item.id)}
        >
          <Ionicons name="close" size={18} color="#f44336" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtnSmall, styles.approveBtn]}
          onPress={() => handleApprove(item.id)}
        >
          <Ionicons name="checkmark" size={18} color="#4caf50" />
        </TouchableOpacity>
      </View>
    </View>
  ), [formatCurrency]);

  // Show overlay only on initial load (when we have no data yet)
  const isInitialLoad = loading && stats.totalOrders === 0 && orders.length === 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerTop}>
          <View style={styles.userInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(salesmanName || 'A').charAt(0)}</Text>
            </View>
            <View>
              <Text style={styles.greeting}>Admin Dashboard</Text>
              <Text style={styles.userName}>{salesmanName || 'Admin'}</Text>
              <Text style={styles.userId}>ID: {salesmanId || 'N/A'}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => router.push('/settings')}
          >
            <Ionicons name="settings-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading && !isInitialLoad} onRefresh={refreshData} colors={['#d32f2f']} />
        }
      >
        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          {statCards.map((stat, index) => (
            <View key={index} style={styles.statCard}>
              <View style={[styles.statIconContainer, { backgroundColor: stat.bg }]}>
                <Ionicons name={stat.icon as any} size={18} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Quick Stats Row */}
        <View style={styles.quickStatsRow}>
          <View style={styles.quickStat}>
            <View style={[styles.quickStatDot, { backgroundColor: '#4caf50' }]} />
            <Text style={styles.quickStatLabel}>Approved</Text>
            <Text style={styles.quickStatValue}>{stats.approvedOrders}</Text>
          </View>
          <View style={styles.quickStatDivider} />
          <View style={styles.quickStat}>
            <View style={[styles.quickStatDot, { backgroundColor: '#f44336' }]} />
            <Text style={styles.quickStatLabel}>Rejected</Text>
            <Text style={styles.quickStatValue}>{stats.rejectedOrders}</Text>
          </View>
          <View style={styles.quickStatDivider} />
          <View style={styles.quickStat}>
            <View style={[styles.quickStatDot, { backgroundColor: '#9c27b0' }]} />
            <Text style={styles.quickStatLabel}>Stores</Text>
            <Text style={styles.quickStatValue}>{stats.totalStores}</Text>
          </View>
        </View>

        {/* Pending Orders Section */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.sectionIconContainer}>
              <Ionicons name="time" size={14} color="#ff9800" />
            </View>
            <Text style={styles.sectionTitle}>Pending Approvals</Text>
          </View>
          {pendingOrders.length > 0 && (
            <TouchableOpacity onPress={() => router.push('/(admin)/orders')}>
              <Text style={styles.seeAllText}>See All</Text>
            </TouchableOpacity>
          )}
        </View>

        {isInitialLoad ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color="#d32f2f" />
          </View>
        ) : pendingOrders.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="clipboard-outline" size={32} color="#ccc" />
            </View>
            <Text style={styles.emptySubtext}>No pending approvals</Text>
          </View>
        ) : (
          <FlatList
            data={pendingOrders}
            renderItem={renderPendingOrder}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            contentContainerStyle={styles.pendingList}
          />
        )}
      </ScrollView>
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
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingTop: 10,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10,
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
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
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
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    color: '#666',
    textAlign: 'center',
  },
  quickStatsRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  quickStat: {
    flex: 1,
    alignItems: 'center',
    minWidth: 0,
    paddingHorizontal: 2,
  },
  quickStatDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: 4,
  },
  quickStatLabel: {
    fontSize: 10,
    color: '#666',
    marginBottom: 2,
    textAlign: 'center',
  },
  quickStatValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  quickStatDivider: {
    width: 1,
    backgroundColor: '#e8ecf4',
    marginHorizontal: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#fff3e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  seeAllText: {
    fontSize: 12,
    color: '#d32f2f',
    fontWeight: '600',
  },
  pendingList: {
    gap: 10,
  },
  pendingCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  pendingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  pendingInfo: {
    flex: 1,
  },
  pendingStore: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a2e',
    marginBottom: 2,
  },
  pendingSalesman: {
    fontSize: 11,
    color: '#666',
  },
  pendingAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#d32f2f',
  },
  pendingDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 12,
  },
  pendingDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pendingDetailText: {
    fontSize: 11,
    color: '#666',
  },
  locationWarningSmall: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#fff3e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pendingActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  actionBtnSmall: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  approveBtn: {
    backgroundColor: '#e8f5e9',
  },
  rejectBtn: {
    backgroundColor: '#ffebee',
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  emptyIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  emptySubtext: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
});
