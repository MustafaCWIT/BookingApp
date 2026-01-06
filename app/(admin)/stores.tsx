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
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdmin, AdminStore } from '../../contexts/AdminContext';

export default function StoresScreen() {
  const insets = useSafeAreaInsets();
  const { stores, loading, refreshData, deleteStores } = useAdmin();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'default' | 'registered'>('all');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedStores, setSelectedStores] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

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

  const toggleStoreSelection = (storeId: string) => {
    setSelectedStores(prev => {
      const newSet = new Set(prev);
      if (newSet.has(storeId)) {
        newSet.delete(storeId);
      } else {
        newSet.add(storeId);
      }
      return newSet;
    });
  };

  const selectAllFiltered = () => {
    const allIds = filteredStores.map(s => s.id);
    setSelectedStores(new Set(allIds));
  };

  const clearSelection = () => {
    setSelectedStores(new Set());
    setSelectionMode(false);
  };

  const handleDeleteSelected = () => {
    if (selectedStores.size === 0) return;

    Alert.alert(
      'Delete Stores',
      `Are you sure you want to delete ${selectedStores.size} store${selectedStores.size > 1 ? 's' : ''}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              await deleteStores(Array.from(selectedStores));
              Alert.alert('Success', `${selectedStores.size} store${selectedStores.size > 1 ? 's' : ''} deleted successfully`);
              clearSelection();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete stores. Please try again.');
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  const isSelected = (storeId: string) => selectedStores.has(storeId);

  const renderStoreCard = ({ item }: { item: AdminStore }) => (
    <TouchableOpacity
      style={[styles.storeCard, isSelected(item.id) && styles.storeCardSelected]}
      onPress={() => {
        if (selectionMode) {
          toggleStoreSelection(item.id);
        }
      }}
      onLongPress={() => {
        if (!selectionMode) {
          setSelectionMode(true);
          toggleStoreSelection(item.id);
        }
      }}
      activeOpacity={selectionMode ? 0.7 : 1}
    >
      <View style={styles.cardHeader}>
        {selectionMode && (
          <TouchableOpacity
            style={styles.checkboxContainer}
            onPress={() => toggleStoreSelection(item.id)}
          >
            <View style={[styles.checkbox, isSelected(item.id) && styles.checkboxSelected]}>
              {isSelected(item.id) && (
                <Ionicons name="checkmark" size={14} color="#fff" />
              )}
            </View>
          </TouchableOpacity>
        )}
        <View style={styles.storeIconContainer}>
          <Ionicons name="storefront" size={18} color={item.isDefault ? '#2196f3' : '#d32f2f'} />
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
            <Ionicons name="location-outline" size={12} color="#666" />
            <Text style={styles.storeAddress} numberOfLines={1}>{item.address}</Text>
          </View>
          {item.phone && (
            <View style={styles.addressRow}>
              <Ionicons name="call-outline" size={12} color="#666" />
              <Text style={styles.storeAddress}>{item.phone}</Text>
            </View>
          )}
        </View>
      </View>

      {!item.isDefault && item.registeredByName && (
        <View style={styles.registeredByContainer}>
          <Ionicons name="person-outline" size={12} color="#666" />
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
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
        {selectionMode ? (
          <View style={styles.selectionHeader}>
            <TouchableOpacity style={styles.headerActionBtn} onPress={clearSelection}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.selectionCount}>{selectedStores.size} selected</Text>
            <View style={styles.selectionActions}>
              <TouchableOpacity style={styles.headerActionBtn} onPress={selectAllFiltered}>
                <Ionicons name="checkbox-outline" size={22} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.headerActionBtn, styles.deleteBtn]}
                onPress={handleDeleteSelected}
                disabled={selectedStores.size === 0 || isDeleting}
              >
                <Ionicons name="trash-outline" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Stores</Text>
            <Text style={styles.headerSubtitle}>{stores.length} Total Stores</Text>
          </View>
        )}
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
  selectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  selectionCount: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  selectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtn: {
    backgroundColor: 'rgba(255,255,255,0.3)',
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
    paddingTop: 12,
    gap: 6,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#fff',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  filterTabActive: {
    backgroundColor: '#d32f2f',
  },
  filterTabText: {
    fontSize: 11,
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
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  storeCardSelected: {
    backgroundColor: '#ffebee',
    borderWidth: 1,
    borderColor: '#d32f2f',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  checkboxContainer: {
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 8,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#ccc',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  checkboxSelected: {
    backgroundColor: '#d32f2f',
    borderColor: '#d32f2f',
  },
  storeIconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  storeInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  storeName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a2e',
    flex: 1,
    marginRight: 6,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  typeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  storeAddress: {
    fontSize: 12,
    color: '#666',
    flex: 1,
  },
  registeredByContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginTop: 8,
    gap: 4,
  },
  registeredByText: {
    fontSize: 11,
    color: '#666',
  },
  registeredByName: {
    fontWeight: '600',
    color: '#d32f2f',
  },
  coordinatesRow: {
    flexDirection: 'row',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
    gap: 16,
  },
  coordinateItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  coordinateLabel: {
    fontSize: 11,
    color: '#666',
  },
  coordinateValue: {
    fontSize: 11,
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
