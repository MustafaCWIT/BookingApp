import React from 'react';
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

  const pendingOrders = orders.filter(o => o.status === 'pending').slice(0, 5);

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

  const statCards = [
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
  ];

  const renderPendingOrder = ({ item }: { item: AdminOrder }) => (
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
  );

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
          <RefreshControl refreshing={loading} onRefresh={refreshData} colors={['#d32f2f']} />
        }
      >
        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          {statCards.map((stat, index) => (
            <View key={index} style={styles.statCard}>
              <View style={[styles.statIconContainer, { backgroundColor: stat.bg }]}>
                <Ionicons name={stat.icon as any} size={22} color={stat.color} />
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
            <View style={[styles.quickStatDot, { backgroundColor: '#2196f3' }]} />
            <Text style={styles.quickStatLabel}>Active</Text>
            <Text style={styles.quickStatValue}>{stats.activeSalesmen}</Text>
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
          <Text style={styles.sectionTitle}>Pending Approvals</Text>
          {pendingOrders.length > 0 && (
            <TouchableOpacity onPress={() => router.push('/(admin)/orders')}>
              <Text style={styles.seeAllText}>See All</Text>
            </TouchableOpacity>
          )}
        </View>

        {pendingOrders.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-circle" size={48} color="#4caf50" />
            <Text style={styles.emptyText}>All caught up!</Text>
            <Text style={styles.emptySubtext}>No pending orders to approve</Text>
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
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  statIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1a1a2e',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  quickStatsRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  quickStat: {
    flex: 1,
    alignItems: 'center',
  },
  quickStatDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginBottom: 6,
  },
  quickStatLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 2,
  },
  quickStatValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  quickStatDivider: {
    width: 1,
    backgroundColor: '#e8ecf4',
    marginHorizontal: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  seeAllText: {
    fontSize: 14,
    color: '#d32f2f',
    fontWeight: '600',
  },
  pendingList: {
    gap: 12,
  },
  pendingCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  pendingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  pendingInfo: {
    flex: 1,
  },
  pendingStore: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a2e',
    marginBottom: 2,
  },
  pendingSalesman: {
    fontSize: 13,
    color: '#666',
  },
  pendingAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#d32f2f',
  },
  pendingDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 16,
  },
  pendingDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pendingDetailText: {
    fontSize: 12,
    color: '#666',
  },
  locationWarningSmall: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff3e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pendingActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  actionBtnSmall: {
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
    paddingVertical: 40,
    backgroundColor: '#fff',
    borderRadius: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a2e',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
});
