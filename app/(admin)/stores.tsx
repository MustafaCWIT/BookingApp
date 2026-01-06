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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdmin, AdminStore } from '../../contexts/AdminContext';

export default function StoresScreen() {
  const insets = useSafeAreaInsets();
  const { stores, loading, refreshData } = useAdmin();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'default' | 'registered'>('all');

  // Filter stores
  let filteredStores = stores;

  if (filterType === 'default') {
    filteredStores = filteredStores.filter(s => s.isDefault);
  } else if (filterType === 'registered') {
    filteredStores = filteredStores.filter(s => !s.isDefault);
  }

  if (searchQuery.trim()) {
    const query = searchQuery.trim().toLowerCase();
    filteredStores = filteredStores.filter(s =>
      s.name.toLowerCase().includes(query) ||
      s.address.toLowerCase().includes(query) ||
      (s.registeredByName && s.registeredByName.toLowerCase().includes(query))
    );
  }

  const defaultCount = stores.filter(s => s.isDefault).length;
  const registeredCount = stores.filter(s => !s.isDefault).length;

  const renderStoreCard = ({ item }: { item: AdminStore }) => (
    <View style={styles.storeCard}>
      <View style={styles.cardHeader}>
        <View style={styles.storeIconContainer}>
          <Ionicons name="storefront" size={22} color={item.isDefault ? '#2196f3' : '#d32f2f'} />
        </View>
        <View style={styles.storeInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.storeName}>{item.name}</Text>
            <View style={[styles.typeBadge, { backgroundColor: item.isDefault ? '#e3f2fd' : '#ffebee' }]}>
              <Text style={[styles.typeText, { color: item.isDefault ? '#2196f3' : '#d32f2f' }]}>
                {item.isDefault ? 'Default' : 'Registered'}
              </Text>
            </View>
          </View>
          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={14} color="#666" />
            <Text style={styles.storeAddress}>{item.address}</Text>
          </View>
          {item.phone && (
            <View style={styles.addressRow}>
              <Ionicons name="call-outline" size={14} color="#666" />
              <Text style={styles.storeAddress}>{item.phone}</Text>
            </View>
          )}
        </View>
      </View>

      {!item.isDefault && item.registeredByName && (
        <View style={styles.registeredByContainer}>
          <Ionicons name="person-outline" size={14} color="#666" />
          <Text style={styles.registeredByText}>
            Registered by <Text style={styles.registeredByName}>{item.registeredByName}</Text>
          </Text>
        </View>
      )}

      <View style={styles.coordinatesRow}>
        <View style={styles.coordinateItem}>
          <Text style={styles.coordinateLabel}>Lat:</Text>
          <Text style={styles.coordinateValue}>{item.latitude.toFixed(6)}</Text>
        </View>
        <View style={styles.coordinateItem}>
          <Text style={styles.coordinateLabel}>Long:</Text>
          <Text style={styles.coordinateValue}>{item.longitude.toFixed(6)}</Text>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Stores</Text>
          <Text style={styles.headerSubtitle}>{stores.length} Total Stores</Text>
        </View>
      </LinearGradient>

      {/* Filter Tabs */}
      <View style={styles.filterTabs}>
        <TouchableOpacity
          style={[styles.filterTab, filterType === 'all' && styles.filterTabActive]}
          onPress={() => setFilterType('all')}
        >
          <Text style={[styles.filterTabText, filterType === 'all' && styles.filterTabTextActive]}>
            All ({stores.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filterType === 'default' && styles.filterTabActive]}
          onPress={() => setFilterType('default')}
        >
          <Text style={[styles.filterTabText, filterType === 'default' && styles.filterTabTextActive]}>
            Default ({defaultCount})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filterType === 'registered' && styles.filterTabActive]}
          onPress={() => setFilterType('registered')}
        >
          <Text style={[styles.filterTabText, filterType === 'registered' && styles.filterTabTextActive]}>
            Registered ({registeredCount})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search stores..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.trim().length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.searchClearBtn}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Stores List */}
      <FlatList
        data={filteredStores}
        renderItem={renderStoreCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refreshData} colors={['#d32f2f']} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="storefront-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No stores found</Text>
          </View>
        }
      />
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
  filterTabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 8,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  filterTabActive: {
    backgroundColor: '#d32f2f',
  },
  filterTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  filterTabTextActive: {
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
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  storeCard: {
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  storeIconContainer: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  storeInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
    flex: 1,
    marginRight: 8,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  storeAddress: {
    fontSize: 13,
    color: '#666',
    flex: 1,
  },
  registeredByContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 12,
    gap: 6,
  },
  registeredByText: {
    fontSize: 12,
    color: '#666',
  },
  registeredByName: {
    fontWeight: '600',
    color: '#d32f2f',
  },
  coordinatesRow: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
    gap: 20,
  },
  coordinateItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  coordinateLabel: {
    fontSize: 12,
    color: '#666',
  },
  coordinateValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1a1a2e',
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
});
