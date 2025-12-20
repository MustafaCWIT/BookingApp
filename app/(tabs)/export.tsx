import React, { useState } from 'react';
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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const { width } = Dimensions.get('window');

interface OrderItem {
  productName: string;
  productCode: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

interface Order {
  id: string;
  storeName: string;
  storeAddress: string;
  items: OrderItem[];
  storeTotal: number;
  date: string;
  time: string;
  status: 'draft' | 'pending' | 'approved';
}

// Sample data - replace with actual data from your storage
const sampleOrders: Order[] = [
  {
    id: '1',
    storeName: 'Al-Madina Store',
    storeAddress: 'Main Market, Lahore',
    items: [
      { productName: 'Nestle Milk Pack', productCode: 'NMP-001', price: 250, quantity: 10, lineTotal: 2500 },
      { productName: 'Tapal Danedar Tea', productCode: 'TDT-002', price: 680, quantity: 5, lineTotal: 3400 },
      { productName: 'National Salt 800g', productCode: 'NST-004', price: 85, quantity: 20, lineTotal: 1700 },
    ],
    storeTotal: 7600,
    date: '20 Dec 2024',
    time: '09:30 AM',
    status: 'approved',
  },
  {
    id: '2',
    storeName: 'City Mart',
    storeAddress: 'DHA Phase 5',
    items: [
      { productName: 'Dalda Cooking Oil 5L', productCode: 'DCO-003', price: 2850, quantity: 3, lineTotal: 8550 },
      { productName: 'Surf Excel 1kg', productCode: 'SEX-006', price: 450, quantity: 8, lineTotal: 3600 },
    ],
    storeTotal: 12150,
    date: '20 Dec 2024',
    time: '10:45 AM',
    status: 'approved',
  },
  {
    id: '3',
    storeName: 'Super Save',
    storeAddress: 'Gulberg III',
    items: [
      { productName: 'Shan Biryani Masala', productCode: 'SBM-005', price: 120, quantity: 15, lineTotal: 1800 },
      { productName: 'Lux Soap Pack', productCode: 'LSP-007', price: 320, quantity: 10, lineTotal: 3200 },
      { productName: 'Colgate Toothpaste', productCode: 'CTP-008', price: 180, quantity: 12, lineTotal: 2160 },
      { productName: 'Sunridge Atta 10kg', productCode: 'SAT-009', price: 1650, quantity: 4, lineTotal: 6600 },
    ],
    storeTotal: 13760,
    date: '20 Dec 2024',
    time: '12:15 PM',
    status: 'pending',
  },
  {
    id: '4',
    storeName: 'Khan Brothers',
    storeAddress: 'Model Town',
    items: [
      { productName: 'Rafhan Custard', productCode: 'RCP-010', price: 280, quantity: 6, lineTotal: 1680 },
      { productName: 'Nestle Milk Pack', productCode: 'NMP-001', price: 250, quantity: 15, lineTotal: 3750 },
    ],
    storeTotal: 5430,
    date: '20 Dec 2024',
    time: '02:30 PM',
    status: 'approved',
  },
];

const ExportScreen = ({ 
  salesmanId = 'SM-001', 
  salesmanName = 'Ahmed Khan',
  onBack 
}: { 
  salesmanId?: string; 
  salesmanName?: string;
  onBack?: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  const formatCurrency = (amount: number) => `Rs ${amount.toLocaleString()}`;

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
      month: 'short',
      year: 'numeric',
    });
  };

  // Calculate summary stats
  const totalOrders = sampleOrders.length;
  const totalStores = new Set(sampleOrders.map(o => o.storeName)).size;
  const totalItems = sampleOrders.reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0), 0);
  const grandTotal = sampleOrders.reduce((sum, o) => sum + o.storeTotal, 0);
  const approvedOrders = sampleOrders.filter(o => o.status === 'approved').length;
  const pendingOrders = sampleOrders.filter(o => o.status === 'pending').length;

  const generateCSV = () => {
    const headers = [
      'Salesman ID',
      'Salesman Name',
      'Store Name',
      'Store Address',
      'Product Name',
      'Product Code',
      'Unit Price',
      'Quantity',
      'Line Total',
      'Store Total',
      'Order Date',
      'Order Time',
      'Status',
    ].join(',');

    const rows: string[] = [];

    sampleOrders.forEach(order => {
      order.items.forEach((item, index) => {
        rows.push([
          salesmanId,
          `"${salesmanName}"`,
          `"${order.storeName}"`,
          `"${order.storeAddress}"`,
          `"${item.productName}"`,
          item.productCode,
          item.price,
          item.quantity,
          item.lineTotal,
          index === 0 ? order.storeTotal : '',
          `"${order.date}"`,
          `"${order.time}"`,
          order.status,
        ].join(','));
      });
    });

    return `${headers}\n${rows.join('\n')}`;
  };

  const handleExport = async () => {
    setIsExporting(true);
    setExportSuccess(false);

    try {
      const csvContent = generateCSV();
      const fileName = `Orders_${salesmanId}_${getShortDate(selectedDate).replace(/\s/g, '_')}.csv`;
      const filePath = `${FileSystem.documentDirectory}${fileName}`;

      await FileSystem.writeAsStringAsync(filePath, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      const canShare = await Sharing.isAvailableAsync();
      
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'text/csv',
          dialogTitle: 'Export Orders CSV',
          UTI: 'public.comma-separated-values-text',
        });
      }

      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
    } catch (error) {
      Alert.alert('Export Failed', 'Unable to export orders. Please try again.');
      console.error('Export error:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const statusConfig = {
    draft: { color: '#ff9800', bg: '#fff3e0', label: 'Draft' },
    pending: { color: '#2196f3', bg: '#e3f2fd', label: 'Pending' },
    approved: { color: '#4caf50', bg: '#e8f5e9', label: 'Approved' },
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

  const renderOrderCard = ({ item }: { item: Order }) => {
    const config = statusConfig[item.status];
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
              {formatCurrency(item.storeTotal)}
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
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a73e8" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#1a73e8', '#0d47a1']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <TouchableOpacity style={styles.backBtn} onPress={onBack}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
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
        <Text style={styles.sectionTitle}>Orders Summary</Text>
        <Text style={styles.sectionSubtitle}>{totalOrders} orders placed today</Text>
      </View>

      {/* Orders List */}
      <FlatList
        data={sampleOrders}
        renderItem={renderOrderCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.ordersList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="document-outline" size={64} color="#ccc" />
            <Text style={styles.emptyTitle}>No Orders Today</Text>
            <Text style={styles.emptySubtitle}>You haven't placed any orders yet</Text>
          </View>
        }
      />

      {/* Export Button */}
      <View style={[styles.exportSection, { paddingBottom: insets.bottom + 16 }]}>
        {exportSuccess && (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={20} color="#4caf50" />
            <Text style={styles.successText}>Orders exported successfully!</Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.exportBtn}
          onPress={handleExport}
          disabled={isExporting || sampleOrders.length === 0}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={sampleOrders.length === 0 ? ['#bdbdbd', '#9e9e9e'] : ['#4caf50', '#2e7d32']}
            style={styles.exportBtnGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            {isExporting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="download-outline" size={24} color="#fff" />
                <View style={styles.exportBtnTextContainer}>
                  <Text style={styles.exportBtnTitle}>Export Today's Orders</Text>
                  <Text style={styles.exportBtnSubtitle}>Download as CSV file</Text>
                </View>
                <Ionicons name="share-outline" size={22} color="#fff" />
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* CSV Preview Info */}
        <View style={styles.csvInfo}>
          <Ionicons name="information-circle-outline" size={16} color="#888" />
          <Text style={styles.csvInfoText}>
            CSV includes: Salesman ID, Store, Products, Prices, Quantities, Totals & Date
          </Text>
        </View>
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
    paddingBottom: 20,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingTop: 10,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 16,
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
    marginBottom: 16,
  },
  dateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 10,
  },
  dateText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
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
    fontSize: 22,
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
    marginHorizontal: 16,
    marginTop: -10,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  grandTotalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  grandTotalIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  grandTotalLabel: {
    fontSize: 12,
    color: '#666',
  },
  grandTotalValue: {
    fontSize: 22,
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
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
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
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#e3f2fd',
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
    padding: 12,
    marginTop: 14,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 30,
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
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
    paddingTop: 14,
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
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 10,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8f5e9',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  successText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4caf50',
  },
  exportBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#4caf50',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  exportBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 14,
  },
  exportBtnTextContainer: {
    flex: 1,
  },
  exportBtnTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
  },
  exportBtnSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  csvInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    gap: 6,
  },
  csvInfoText: {
    fontSize: 11,
    color: '#888',
    textAlign: 'center',
  },
});

export default ExportScreen;