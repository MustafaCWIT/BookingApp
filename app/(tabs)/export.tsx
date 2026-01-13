import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  Alert,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useAuth } from '../../contexts/AuthContext';
import { useOrders, Order } from '../../contexts/OrdersContext';
import { useDistributions } from '../../contexts/DistributionsContext';
import { LoadingOverlay } from '../../components/LoadingOverlay';

const { width } = Dimensions.get('window');

// Order and OrderItem are imported from OrdersContext

const ExportScreen = () => {
  const insets = useSafeAreaInsets();
  const { salesmanId, salesmanName } = useAuth();
  const { getUnexportedOrders, markOrdersAsExported, orders, loading: ordersLoading } = useOrders();
  const { distributions, loading: distsLoading } = useDistributions();
  const [isExporting, setIsExporting] = useState(false);
  const loading = ordersLoading || distsLoading || isExporting;
  const [exportSuccess, setExportSuccess] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  // Get only unexported orders
  const unexportedOrders = useMemo(() => getUnexportedOrders(), [orders]);
  const hasAnyOrders = orders.length > 0;

  const formatCurrency = useCallback((amount: number) => `Rs ${amount.toLocaleString()}`, []);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const getShortDate = (date: Date) => {
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).replace(/\//g, '-');
  };

  // Calculate summary stats from unexported orders only
  const { totalOrders, totalStores, totalItems, grandTotal, approvedOrders, pendingOrders } = useMemo(() => ({
    totalOrders: unexportedOrders.length,
    totalStores: new Set(unexportedOrders.map(o => o.storeName)).size,
    totalItems: unexportedOrders.reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0), 0),
    grandTotal: unexportedOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    approvedOrders: unexportedOrders.filter(o => o.status === 'approved').length,
    pendingOrders: unexportedOrders.filter(o => o.status === 'pending').length,
  }), [unexportedOrders]);

  const generateSQL = () => {
    const sqlStatements: string[] = [];

    // Add header comment
    sqlStatements.push('-- SQL INSERT Statements for Orders Export');
    sqlStatements.push(`-- Generated on: ${new Date().toISOString()}`);
    sqlStatements.push(`-- Salesman ID: ${salesmanId || 'N/A'}`);
    sqlStatements.push('');

    if (unexportedOrders.length === 0) {
      sqlStatements.push('-- No orders to export');
      return sqlStatements.join('\n');
    }

    // Generate INSERT statements for order_header
    sqlStatements.push('-- Table: order_header');
    sqlStatements.push('-- Columns: order_id, customer_type_id, ob_id, sm_id, dist_id, order_date,created_at');
    sqlStatements.push('');

    unexportedOrders.forEach(order => {
      const dist = distributions.find(d => d.id === order.distributionId);

      const orderId = order.id;
      const customerTypeId = order.customerTypeId || 'NULL';
      const obId = order.obId || 'NULL';
      const smId = order.smId || 'NULL';
      const distId = dist?.distId || 'NULL';
      // Use user-selected orderDate from distribution modal
      const orderDate = order.orderDate || new Date().toISOString().split('T')[0];
      // Get createdAt from order (actual creation timestamp from database)
      const createdAt = order.createdAt ? order.createdAt.replace('T', ' ').replace(/Z$/, '').split('.')[0] : new Date().toISOString().replace('T', ' ').split('.')[0];
      const orderStatus = 'pending';

      sqlStatements.push(
        `INSERT INTO order_header_hold (order_id, customer_type_id, ob_id, sm_id, dist_id, order_date, order_status, created_at) VALUES (` +
        `'${orderId}', ` +
        `${customerTypeId}, ` +
        `${obId}, ` +
        `${smId}, ` +
        `${distId}, ` +
        `'${orderDate}', ` +
        `'${orderStatus}', ` +
        `'${createdAt}'` +
        `);`
      );
    });

    sqlStatements.push('');
    sqlStatements.push('-- Table: order_items');
    sqlStatements.push('-- Columns: id, order_id, product_id, price, qty, dist_id');
    sqlStatements.push('');

    unexportedOrders.forEach(order => {
      const dist = distributions.find(d => d.id === order.distributionId);
      const distId = dist?.distId || 'NULL';

      if (order.items && order.items.length > 0) {
        order.items.forEach(item => {
          const productId = item.productId || 'NULL';
          const price = item.price;
          const quantity = item.quantity;
          const itemId = item.id;

          sqlStatements.push(
            `INSERT INTO order_details_hold (id, order_id, product_id, price, qty, dist_id) VALUES (` +
            `'${itemId}', ` +
            `'${order.id}', ` +
            `${productId}, ` +
            `${price}, ` +
            `${quantity}, ` +
            `${distId}` +
            `);`
          );
        });
      }
    });

    sqlStatements.push('');
    sqlStatements.push('-- End of SQL Export');

    return sqlStatements.join('\n');
  };

  const handleExport = async () => {
    if (unexportedOrders.length === 0) {
      Alert.alert('No Orders', 'There are no new orders to export. All orders have already been exported.');
      return;
    }

    setIsExporting(true);
    setExportSuccess(false);

    try {
      const sqlContent = generateSQL();
      // Get the first unexported order to extract distribution details
      const firstOrder = unexportedOrders[0];
      const dist = distributions.find(d => d.id === firstOrder?.distributionId);

      const clientCode = dist?.clientCode || 'UnknownClient';
      const orderDate = getShortDate(selectedDate);
      // Use salesmanId as ob_id (order booker id)
      const obId = salesmanId || 'UnknownBooker';
      const distId = dist?.distId || 'UnknownDistId';

      const baseFileName = `${clientCode}-${orderDate}-${obId}-${distId}`;
      const fileName = `${baseFileName}.sql`;

      // Handle different platforms
      if (Platform.OS === 'web') {
        // Web: Use blob download
        if (typeof window !== 'undefined' && window.document) {
          const blob = new Blob([sqlContent], { type: 'text/sql' });
          const url = URL.createObjectURL(blob);
          const link = window.document.createElement('a');
          link.href = url;
          link.download = fileName;
          window.document.body.appendChild(link);
          link.click();
          window.document.body.removeChild(link);
          URL.revokeObjectURL(url);

          // Mark orders as exported instead of deleting
          const orderIds = unexportedOrders.map(o => o.id);
          await markOrdersAsExported(orderIds);

          setExportSuccess(true);
          setTimeout(() => setExportSuccess(false), 3000);
          return;
        }
      }

      // Mobile: Use FileSystem API (legacy) to save file
      const docDir = FileSystem.documentDirectory;
      const fileUri = docDir ? `${docDir}${fileName}` : fileName;

      // Write SQL file
      await FileSystem.writeAsStringAsync(fileUri, sqlContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      // Verify file was written by reading it back
      const verifyFile = await FileSystem.readAsStringAsync(fileUri);

      if (verifyFile.length === 0) {
        Alert.alert('Warning', 'File was created but appears to be empty. Please check the export.');
      }

      // Try to share the file
      try {
        const canShare = await Sharing.isAvailableAsync();

        if (canShare) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'text/plain', // Use text/plain for .sql
            dialogTitle: 'Share Orders Export',
            UTI: 'public.plain-text',
          });
        } else {
          // On platforms without sharing, show success message with file path
          Alert.alert(
            'Export Ready',
            `File saved:\n\n${fileName}\n\nLocation: ${docDir}\n\nYou can find it in your device's file system.`
          );
        }

        // After successful share or save, mark processed orders as exported
        const orderIds = unexportedOrders.map(o => o.id);
        await markOrdersAsExported(orderIds);

        setExportSuccess(true);
        setTimeout(() => setExportSuccess(false), 3000);
      } catch (shareError) {
        // Sharing failed but file was already written - still mark processed orders as exported
        const orderIds = unexportedOrders.map(o => o.id);
        await markOrdersAsExported(orderIds);

        Alert.alert(
          'Export Complete & List Cleared',
          `File saved successfully!\n\n${fileName}\n\nProcessed orders have been cleared from your list.`
        );
        setExportSuccess(true);
        setTimeout(() => setExportSuccess(false), 3000);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      Alert.alert('Export Failed', `Unable to export orders.\n\nError: ${errorMessage}\n\nPlease try again.`);
    } finally {
      setIsExporting(false);
    }
  };

  // Default status config for unknown statuses
  const defaultStatusConfig = { color: '#757575', bg: '#f5f5f5', label: 'Unknown' };

  const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
    draft: { color: '#ff9800', bg: '#fff3e0', label: 'Draft' },
    pending: { color: '#2196f3', bg: '#e3f2fd', label: 'Pending' },
    approved: { color: '#4caf50', bg: '#e8f5e9', label: 'Approved' },
    rejected: { color: '#f44336', bg: '#ffebee', label: 'Rejected' },
    exported: { color: '#9c27b0', bg: '#f3e5f5', label: 'Exported' },
    processing: { color: '#00bcd4', bg: '#e0f7fa', label: 'Processing' },
    shipped: { color: '#3f51b5', bg: '#e8eaf6', label: 'Shipped' },
    delivered: { color: '#009688', bg: '#e0f2f1', label: 'Delivered' },
    cancelled: { color: '#795548', bg: '#efebe9', label: 'Cancelled' },
    on_hold: { color: '#607d8b', bg: '#eceff1', label: 'On Hold' },
    returned: { color: '#e91e63', bg: '#fce4ec', label: 'Returned' },
    refunded: { color: '#673ab7', bg: '#ede7f6', label: 'Refunded' },
    completed: { color: '#4caf50', bg: '#e8f5e9', label: 'Completed' },
    failed: { color: '#f44336', bg: '#ffebee', label: 'Failed' },
    confirmed: { color: '#8bc34a', bg: '#f1f8e9', label: 'Confirmed' },
  };

  // Helper function to get status config with fallback
  const getStatusConfig = (status: string) => {
    if (status && statusConfig[status]) {
      return statusConfig[status];
    }
    // Return default with the actual status as label if it exists
    return { ...defaultStatusConfig, label: status || 'Unknown' };
  };

  const renderStatCard = (icon: string, label: string, value: string | number, color: string) => (
    <View style={styles.statCard}>
      <View style={[styles.statIconContainer, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon as any} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const renderOrderCard = useCallback(({ item }: { item: Order }) => {
    const config = getStatusConfig(item.status);
    const isExpanded = expandedOrder === item.id;

    return (
      <TouchableOpacity
        style={styles.orderCard}
        onPress={() => setExpandedOrder(isExpanded ? null : item.id)}
        activeOpacity={0.7}
      >
        <View style={styles.orderHeader}>
          <View style={styles.storeInfo}>
            <View style={styles.storeIconBox}>
              <Ionicons name="storefront" size={20} color="#1a73e8" />
            </View>
            <View style={styles.storeDetails}>
              <Text style={styles.storeName}>{item.storeName}</Text>
              <View style={styles.metaRow}>
                <Ionicons name="business-outline" size={12} color="#00796b" />
                <Text style={[styles.metaText, { color: '#00796b', fontWeight: '600' }]}>
                  {distributions.find(d => d.id === item.distributionId)?.name || 'Unknown'}
                </Text>
                <View style={styles.metaDivider} />
                <Ionicons name="time-outline" size={12} color="#888" />
                <Text style={styles.metaText}>{item.time}</Text>
              </View>
            </View>
          </View>
          <View style={styles.orderRight}>
            <View style={[styles.statusBadge, { backgroundColor: config.bg }]}>
              <Text style={[styles.statusText, { color: config.color }]}>{config.label}</Text>
            </View>
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#999"
              style={styles.expandIcon}
            />
          </View>
        </View>

        <View style={styles.orderSummary}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Items</Text>
            <Text style={styles.summaryValue}>{item.items.length}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Quantity</Text>
            <Text style={styles.summaryValue}>
              {item.items.reduce((sum, i) => sum + i.quantity, 0)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Total</Text>
            <Text style={[styles.summaryValue, styles.totalValue]}>
              {formatCurrency(item.totalAmount)}
            </Text>
          </View>
        </View>

        {isExpanded && (
          <View style={styles.itemsList}>
            <View style={styles.itemsHeader}>
              <Text style={styles.itemsHeaderText}>Order Details</Text>
            </View>
            {item.items.map((orderItem, index) => (
              <View key={index} style={styles.lineItem}>
                <View style={styles.lineItemLeft}>
                  <Text style={styles.lineItemName}>{orderItem.productName}</Text>
                  <Text style={styles.lineItemCode}>{orderItem.productCode}</Text>
                </View>
                <View style={styles.lineItemRight}>
                  <Text style={styles.lineItemQty}>
                    {formatCurrency(orderItem.price)} × {orderItem.quantity}
                  </Text>
                  <Text style={styles.lineItemTotal}>{formatCurrency(orderItem.lineTotal)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </TouchableOpacity>
    );
  }, [expandedOrder, distributions, formatCurrency]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a73e8" translucent={false} />
      <LoadingOverlay visible={loading} />

      {/* Header */}
      <LinearGradient colors={['#1a73e8', '#0d47a1']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <View style={{ width: 40 }} />
          <Text style={styles.headerTitle}>Export Orders</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Date Display */}
        <View style={styles.dateSection}>
          <View style={styles.dateBox}>
            <Ionicons name="calendar" size={20} color="#fff" />
            <Text style={styles.dateText}>{formatDate(selectedDate)}</Text>
          </View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsContainer}>
          {renderStatCard('receipt-outline', 'Orders', totalOrders, '#1a73e8')}
          {renderStatCard('storefront-outline', 'Stores', totalStores, '#9c27b0')}
          {renderStatCard('cube-outline', 'Items', totalItems, '#ff9800')}
        </View>
      </LinearGradient>

      {/* Grand Total Card */}
      <View style={styles.grandTotalCard}>
        <View style={styles.grandTotalLeft}>
          <View style={styles.grandTotalIcon}>
            <Ionicons name="wallet" size={24} color="#fff" />
          </View>
          <View>
            <Text style={styles.grandTotalLabel}>Today's Total Sales</Text>
            <Text style={styles.grandTotalValue}>{formatCurrency(grandTotal)}</Text>
          </View>
        </View>
        <View style={styles.orderStatusSummary}>
          <View style={styles.statusCount}>
            <View style={[styles.statusDot, { backgroundColor: '#4caf50' }]} />
            <Text style={styles.statusCountText}>{approvedOrders} Approved</Text>
          </View>
          <View style={styles.statusCount}>
            <View style={[styles.statusDot, { backgroundColor: '#2196f3' }]} />
            <Text style={styles.statusCountText}>{pendingOrders} Pending</Text>
          </View>
        </View>
      </View>

      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Orders to Export</Text>
        <Text style={styles.sectionSubtitle}>{totalOrders} new orders ready for export</Text>
      </View>

      {/* Orders List */}
      <FlatList
        data={unexportedOrders}
        renderItem={renderOrderCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.ordersList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {hasAnyOrders ? (
              <>
                <Ionicons name="checkmark-circle-outline" size={64} color="#4caf50" />
                <Text style={styles.emptyTitle}>All Caught Up!</Text>
                <Text style={styles.emptySubtitle}>All orders have been exported</Text>
              </>
            ) : (
              <>
                <Ionicons name="document-outline" size={64} color="#ccc" />
                <Text style={styles.emptyTitle}>No Orders Yet</Text>
                <Text style={styles.emptySubtitle}>Create your first order to see it here</Text>
              </>
            )}
          </View>
        }
      />

      {/* Export Button */}
      <View style={[styles.exportSection, { paddingBottom: insets.bottom + 2 }]}>
        {exportSuccess && (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={20} color="#4caf50" />
            <Text style={styles.successText}>Orders exported successfully!</Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.exportBtn}
          onPress={handleExport}
          disabled={isExporting || unexportedOrders.length === 0}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={unexportedOrders.length === 0 ? ['#bdbdbd', '#9e9e9e'] : ['#4caf50', '#2e7d32']}
            style={styles.exportBtnGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            {isExporting ? (
              <>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={styles.exportBtnText}>Exporting...</Text>
              </>
            ) : (
              <>
                <Ionicons name="download-outline" size={18} color="#fff" />
                <Text style={styles.exportBtnText}>Export Orders</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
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
    paddingBottom: 16,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingTop: 10,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  dateSection: {
    alignItems: 'center',
    marginBottom: 14,
  },
  dateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 8,
  },
  dateText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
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
  grandTotalCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: -10,
    borderRadius: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  grandTotalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  grandTotalIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  grandTotalLabel: {
    fontSize: 11,
    color: '#666',
  },
  grandTotalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1a1a2e',
  },
  orderStatusSummary: {
    gap: 6,
  },
  statusCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusCountText: {
    fontSize: 12,
    color: '#666',
  },
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
  ordersList: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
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
  storeIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  storeDetails: {
    flex: 1,
  },
  storeName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#888',
  },
  metaDivider: {
    width: 1,
    height: 10,
    backgroundColor: '#ddd',
    marginHorizontal: 4,
  },
  orderRight: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  expandIcon: {
    marginTop: 8,
  },
  orderSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fc',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#e0e0e0',
  },
  summaryLabel: {
    fontSize: 11,
    color: '#888',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  totalValue: {
    color: '#1a73e8',
  },
  itemsList: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
    paddingTop: 10,
  },
  itemsHeader: {
    marginBottom: 10,
  },
  itemsHeaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  lineItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  lineItemLeft: {
    flex: 1,
  },
  lineItemName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1a1a2e',
  },
  lineItemCode: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },
  lineItemRight: {
    alignItems: 'flex-end',
  },
  lineItemQty: {
    fontSize: 11,
    color: '#888',
  },
  lineItemTotal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a73e8',
    marginTop: 2,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
  },
  exportSection: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8f5e9',
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 12,
    gap: 8,
  },
  successText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4caf50',
  },
  exportBtn: {
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#4caf50',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
    alignSelf: 'center',
  },
  exportBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    gap: 8,
    minWidth: 140,
  },
  exportBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});

export default ExportScreen;