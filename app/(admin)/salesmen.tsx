import React, { useState, useMemo, useCallback } from 'react';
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
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdmin, AdminSalesman, AdminDistribution } from '../../contexts/AdminContext';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import Papa from 'papaparse';
import { supabase } from '../../lib/supabase';
import { hashPin } from '../../utils/pinUtils';

export default function SalesmenScreen() {
  const insets = useSafeAreaInsets();
  const { salesmen, distributions, loading, loadingSalesmen, refreshData, addSalesman, deleteSalesmen, updateSalesmanStatus } = useAdmin();
  const [searchQuery, setSearchQuery] = useState('');

  // Selection mode state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedSalesmen, setSelectedSalesmen] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  // Add Salesman Form state
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [newSalesmanId, setNewSalesmanId] = useState('');
  const [newSalesmanName, setNewSalesmanName] = useState('');
  const [newSalesmanEmail, setNewSalesmanEmail] = useState('');
  const [newSalesmanPhone, setNewSalesmanPhone] = useState('');
  const [newSalesmanPin, setNewSalesmanPin] = useState('');
  const [newSalesmanDistributionId, setNewSalesmanDistributionId] = useState('');
  const [distModalVisible, setDistModalVisible] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const formatCurrency = useCallback((amount: number) => {
    return `Rs ${amount.toLocaleString()}`;
  }, []);

  const filteredSalesmen = useMemo(() => {
    if (!searchQuery.trim()) return salesmen;
    const query = searchQuery.trim().toLowerCase();
    return salesmen.filter(s =>
      s.salesmanName.toLowerCase().includes(query) ||
      s.salesmanId.toLowerCase().includes(query) ||
      (s.email && s.email.toLowerCase().includes(query))
    );
  }, [salesmen, searchQuery]);

  // Selection functions
  const toggleSalesmanSelection = (salesmanId: string) => {
    setSelectedSalesmen(prev => {
      const newSet = new Set(prev);
      if (newSet.has(salesmanId)) {
        newSet.delete(salesmanId);
      } else {
        newSet.add(salesmanId);
      }
      return newSet;
    });
  };

  const selectAllFiltered = () => {
    const allIds = filteredSalesmen.map(s => s.id);
    setSelectedSalesmen(new Set(allIds));
  };

  const clearSelection = () => {
    setSelectedSalesmen(new Set());
    setSelectionMode(false);
  };

  const handleDeleteSelected = () => {
    if (selectedSalesmen.size === 0) return;

    Alert.alert(
      'Delete Salesmen',
      `Are you sure you want to delete ${selectedSalesmen.size} salesman${selectedSalesmen.size > 1 ? 's' : ''}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              await deleteSalesmen(Array.from(selectedSalesmen));
              Alert.alert('Success', `${selectedSalesmen.size} salesman${selectedSalesmen.size > 1 ? 's' : ''} deleted successfully`);
              clearSelection();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete salesmen. Please try again.');
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  const isSelected = (salesmanId: string) => selectedSalesmen.has(salesmanId);

  const handleToggleStatus = (salesman: AdminSalesman) => {
    const newStatus = !salesman.isActive;
    const actionText = newStatus ? 'activate' : 'deactivate';

    Alert.alert(
      `${newStatus ? 'Activate' : 'Deactivate'} Salesman`,
      `Are you sure you want to ${actionText} ${salesman.salesmanName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: newStatus ? 'Activate' : 'Deactivate',
          style: newStatus ? 'default' : 'destructive',
          onPress: async () => {
            setUpdatingStatusId(salesman.id);
            try {
              await updateSalesmanStatus(salesman.id, newStatus);
              Alert.alert('Success', `${salesman.salesmanName} has been ${newStatus ? 'activated' : 'deactivated'}`);
            } catch (error) {
              Alert.alert('Error', `Failed to ${actionText} salesman. Please try again.`);
            } finally {
              setUpdatingStatusId(null);
            }
          },
        },
      ]
    );
  };

  const resetAddForm = () => {
    setNewSalesmanId('');
    setNewSalesmanName('');
    setNewSalesmanEmail('');
    setNewSalesmanPhone('');
    setNewSalesmanPin('');
    setNewSalesmanDistributionId('');
  };

  const handleImportCSV = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/comma-separated-values', 'text/csv'],
      });

      if (result.canceled) {
        return;
      }

      setIsImporting(true);
      const fileUri = result.assets[0].uri;

      let csvString = '';
      if (Platform.OS === 'web' && (result.assets[0] as any).file) {
        csvString = await (result.assets[0] as any).file.text();
      } else {
        csvString = await FileSystem.readAsStringAsync(fileUri);
      }

      Papa.parse(csvString, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          const rawData = results.data as any[];
          if (rawData.length === 0) {
            Alert.alert('Error', 'CSV file is empty');
            setIsImporting(false);
            return;
          }

          // Fetch distribution mapping
          const { data: distMap } = await supabase.from('distributions').select('id, dist_id, code, name');

          const salesmenToInsert: any[] = [];
          const userDistributionsToInsert: any[] = [];

          for (const row of rawData) {
            const sId = (row.salesman_id || row.salesmanId || row['Salesman ID'] || '').toString().trim();
            const sName = (row.salesman_name || row.salesmanName || row['Salesman Name'] || '').toString().trim();
            const sPin = (row.pin || row.PIN || '1234').toString().trim();
            const numericDistId = row.dist_id || row.Dist_ID ? Number(row.dist_id || row.Dist_ID) : null;

            if (!sId || !sName) continue;

            // Find distribution
            const distribution = distMap?.find(d =>
              (numericDistId !== null && d.dist_id === numericDistId) ||
              d.code.toLowerCase() === (row.distribution_code || '').toString().toLowerCase() ||
              d.name.toLowerCase() === (row.distribution_name || '').toString().toLowerCase()
            );

            if (!distribution) {
              continue;
            }

            const hashedPin = await hashPin(sPin);

            // We need to insert users first to get their IDs, or we can use a transaction/batch if possible.
            // Supabase doesn't support complex multi-table transactions in one call easily without RPC.
            // We'll insert users, get IDs, then insert user_distributions.
            salesmenToInsert.push({
              salesman_id: sId,
              salesman_name: sName,
              email: row.email || null,
              phone: row.phone || null,
              pin: hashedPin,
              role: 'salesman',
              is_active: true
            });

            // Note: We'll need the user IDs after insertion to populate userDistributionsToInsert.
            // Since batch insert returns data, we can map them.
          }

          if (salesmenToInsert.length === 0) {
            Alert.alert('Error', 'No valid salesmen found in CSV');
            setIsImporting(false);
            return;
          }

          // Insert users
          const { data: insertedUsers, error: userError } = await supabase
            .from('users')
            .insert(salesmenToInsert)
            .select();

          if (userError) {
            Alert.alert('Import Failed', userError.message);
          } else if (insertedUsers) {
            // Map users to their distributions
            const userDists = insertedUsers.map(user => {
              const originalRow = rawData.find(r =>
                (r.salesman_id || r.salesmanId || r['Salesman ID'] || '').toString().trim() === user.salesman_id
              );
              const numericDistId = originalRow.dist_id || originalRow.Dist_ID ? Number(originalRow.dist_id || originalRow.Dist_ID) : null;

              const distribution = distMap?.find(d =>
                (numericDistId !== null && d.dist_id === numericDistId) ||
                d.code.toLowerCase() === (originalRow.distribution_code || '').toString().toLowerCase() ||
                d.name.toLowerCase() === (originalRow.distribution_name || '').toString().toLowerCase()
              );

              return {
                user_id: user.id,
                distribution_id: distribution?.id,
                is_default: true
              };
            }).filter(ud => ud.distribution_id);

            if (userDists.length > 0) {
              await supabase.from('user_distributions').insert(userDists);
            }

            Alert.alert('Success', `Imported ${insertedUsers.length} salesmen successfully!`);
            refreshData();
          }
          setIsImporting(false);
        },
        error: (err: any) => {
          Alert.alert('Error', 'Failed to parse CSV');
          setIsImporting(false);
        }
      });
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred');
      setIsImporting(false);
    }
  };

  const handleAddSalesman = async () => {
    if (!newSalesmanId.trim()) {
      Alert.alert('Error', 'Salesman ID is required');
      return;
    }
    if (!newSalesmanName.trim()) {
      Alert.alert('Error', 'Salesman name is required');
      return;
    }
    if (!newSalesmanPin.trim()) {
      Alert.alert('Error', 'PIN is required');
      return;
    }
    if (newSalesmanPin.trim().length < 4) {
      Alert.alert('Error', 'PIN must be at least 4 digits');
      return;
    }
    if (!newSalesmanDistributionId) {
      Alert.alert('Error', 'Please select a distribution');
      return;
    }

    setIsAdding(true);
    try {
      await addSalesman({
        salesmanId: newSalesmanId.trim(),
        salesmanName: newSalesmanName.trim(),
        email: newSalesmanEmail.trim() || undefined,
        phone: newSalesmanPhone.trim() || undefined,
        pin: newSalesmanPin.trim(),
        distributionId: newSalesmanDistributionId,
      });
      Alert.alert('Success', 'Salesman added successfully');
      setShowRegisterForm(false);
      resetAddForm();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add salesman. Please try again.');
    } finally {
      setIsAdding(false);
    }
  };

  const renderSalesmanCard = useCallback(({ item }: { item: AdminSalesman }) => (
    <TouchableOpacity
      style={[styles.salesmanCard, isSelected(item.id) && styles.salesmanCardSelected]}
      onPress={() => {
        if (selectionMode) {
          toggleSalesmanSelection(item.id);
        }
      }}
      onLongPress={() => {
        if (!selectionMode) {
          setSelectionMode(true);
          toggleSalesmanSelection(item.id);
        }
      }}
      activeOpacity={selectionMode ? 0.7 : 1}
    >
      <View style={styles.cardContent}>
        <View style={styles.cardHeader}>
          {selectionMode && (
            <TouchableOpacity
              style={styles.checkboxContainer}
              onPress={() => toggleSalesmanSelection(item.id)}
            >
              <View style={[styles.checkbox, isSelected(item.id) && styles.checkboxSelected]}>
                {isSelected(item.id) && (
                  <Ionicons name="checkmark" size={14} color="#fff" />
                )}
              </View>
            </TouchableOpacity>
          )}
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>{item.salesmanName.charAt(0)}</Text>
          </View>
          <View style={styles.salesmanInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.salesmanName}>{item.salesmanName}</Text>
              <View style={[styles.statusBadge, { backgroundColor: item.isActive ? '#e8f5e9' : '#ffebee' }]}>
                <View style={[styles.statusDot, { backgroundColor: item.isActive ? '#4caf50' : '#f44336' }]} />
                <Text style={[styles.statusText, { color: item.isActive ? '#4caf50' : '#f44336' }]}>
                  {item.isActive ? 'Active' : 'Inactive'}
                </Text>
              </View>
            </View>
            <Text style={styles.salesmanId}>ID: {item.salesmanId}</Text>
            {item.email && (
              <View style={styles.contactRow}>
                <Ionicons name="mail-outline" size={12} color="#666" />
                <Text style={styles.contactText}>{item.email}</Text>
              </View>
            )}
            {item.phone && (
              <View style={styles.contactRow}>
                <Ionicons name="call-outline" size={12} color="#666" />
                <Text style={styles.contactText}>{item.phone}</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Ionicons name="receipt-outline" size={18} color="#2196f3" />
            <View style={styles.statContent}>
              <Text style={styles.statValue}>{item.orderCount}</Text>
              <Text style={styles.statLabel}>Orders</Text>
            </View>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Ionicons name="cash-outline" size={18} color="#4caf50" />
            <View style={styles.statContent}>
              <Text style={styles.statValue}>{formatCurrency(item.totalRevenue)}</Text>
              <Text style={styles.statLabel}>Revenue</Text>
            </View>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Ionicons name="storefront-outline" size={18} color="#9c27b0" />
            <View style={styles.statContent}>
              <Text style={styles.statValue}>{item.storesRegistered}</Text>
              <Text style={styles.statLabel}>Stores</Text>
            </View>
          </View>
        </View>

        {/* Toggle Status Button - only show when not in selection mode */}
        {!selectionMode && (
          <TouchableOpacity
            style={[
              styles.toggleStatusBtn,
              { backgroundColor: item.isActive ? '#ffebee' : '#e8f5e9' }
            ]}
            onPress={() => handleToggleStatus(item)}
            disabled={updatingStatusId === item.id}
          >
            <Ionicons
              name={item.isActive ? 'person-remove-outline' : 'person-add-outline'}
              size={16}
              color={item.isActive ? '#f44336' : '#4caf50'}
            />
            <Text style={[
              styles.toggleStatusText,
              { color: item.isActive ? '#f44336' : '#4caf50' }
            ]}>
              {updatingStatusId === item.id
                ? 'Updating...'
                : item.isActive ? 'Deactivate' : 'Activate'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  ), [selectionMode, selectedSalesmen, updatingStatusId, formatCurrency]);

  if (showRegisterForm) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

        {/* Header */}
        <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => { setShowRegisterForm(false); resetAddForm(); }} style={styles.headerIconBtn}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={[styles.headerContent, { marginLeft: 12 }]}>
              <Text style={styles.headerTitle}>Add New Salesman</Text>
              <Text style={styles.headerSubtitle}>Create a new salesman account</Text>
            </View>
          </View>
        </LinearGradient>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <ScrollView contentContainerStyle={styles.formContent} showsVerticalScrollIndicator={false}>
            <View style={styles.card}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Salesman ID *</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="id-card-outline" size={20} color="#666" />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter unique salesman ID"
                    placeholderTextColor="#999"
                    value={newSalesmanId}
                    onChangeText={setNewSalesmanId}
                    autoCapitalize="none"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Full Name *</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="person-outline" size={20} color="#666" />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter salesman name"
                    placeholderTextColor="#999"
                    value={newSalesmanName}
                    onChangeText={setNewSalesmanName}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Distribution *</Text>
                <TouchableOpacity
                  style={styles.dropdownWrapper}
                  onPress={() => setDistModalVisible(true)}
                >
                  <Ionicons name="business-outline" size={20} color="#666" />
                  <Text style={[
                    styles.dropdownText,
                    !newSalesmanDistributionId && styles.dropdownPlaceholder
                  ]}>
                    {newSalesmanDistributionId
                      ? distributions.find(d => d.id === newSalesmanDistributionId)?.name
                      : 'Select Distribution'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#999" />
                </TouchableOpacity>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Email (Optional)</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="mail-outline" size={20} color="#666" />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter email address"
                    placeholderTextColor="#999"
                    value={newSalesmanEmail}
                    onChangeText={setNewSalesmanEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Phone (Optional)</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="call-outline" size={20} color="#666" />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter phone number"
                    placeholderTextColor="#999"
                    value={newSalesmanPhone}
                    onChangeText={setNewSalesmanPhone}
                    keyboardType="phone-pad"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>PIN *</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="lock-closed-outline" size={20} color="#666" />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter 4-6 digit PIN"
                    placeholderTextColor="#999"
                    value={newSalesmanPin}
                    onChangeText={setNewSalesmanPin}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.addButton, isAdding && styles.addButtonDisabled]}
                onPress={handleAddSalesman}
                disabled={isAdding}
              >
                {isAdding ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.addButtonText}>Add Salesman</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Distribution Modal */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={distModalVisible}
          onRequestClose={() => setDistModalVisible(false)}
          statusBarTranslucent={true}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContainer, { paddingBottom: insets.bottom || 20 }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Distribution</Text>
                <TouchableOpacity onPress={() => setDistModalVisible(false)}>
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              <FlatList
                data={distributions.filter(d => d.isActive)}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.modalListContent}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[
                      styles.modalListItem,
                      newSalesmanDistributionId === item.id && styles.modalListItemActive
                    ]}
                    onPress={() => {
                      setNewSalesmanDistributionId(item.id);
                      setDistModalVisible(false);
                    }}
                  >
                    <View style={[
                      styles.modalIcon,
                      newSalesmanDistributionId === item.id && styles.modalIconActive
                    ]}>
                      <Ionicons
                        name="business"
                        size={20}
                        color={newSalesmanDistributionId === item.id ? '#fff' : '#666'}
                      />
                    </View>
                    <Text style={[
                      styles.modalItemText,
                      newSalesmanDistributionId === item.id && styles.modalItemTextActive
                    ]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <View style={styles.modalEmptyState}>
                    <Ionicons name="business-outline" size={48} color="#ccc" />
                    <Text style={styles.emptyStateText}>No active distributions found</Text>
                  </View>
                }
              />
            </View>
          </View>
        </Modal>
      </View>
    );
  }
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />
      <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
        {selectionMode ? (
          <View style={styles.selectionHeader}>
            <View style={styles.selectionHeaderLeft}>
              <TouchableOpacity onPress={clearSelection} style={styles.headerIconBtn}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
              <Text style={styles.selectionCount}>{selectedSalesmen.size} selected</Text>
            </View>
            <View style={styles.selectionHeaderRight}>
              <TouchableOpacity onPress={selectAllFiltered} style={styles.headerIconBtn}>
                <Ionicons name="checkbox-outline" size={22} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.headerIconBtn, styles.deleteBtn]}
                onPress={handleDeleteSelected}
                disabled={selectedSalesmen.size === 0 || isDeleting}
              >
                <Ionicons name="trash-outline" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.headerRow}>
            <View style={styles.headerContent}>
              <Text style={styles.headerTitle}>Salesmen</Text>
              <Text style={styles.headerSubtitle}>{salesmen.length} Total</Text>
            </View>
            <TouchableOpacity
              style={[styles.headerAddBtn, { marginRight: 8 }]}
              onPress={handleImportCSV}
              disabled={isImporting}
            >
              {isImporting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="cloud-upload" size={22} color="#fff" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerAddBtn}
              onPress={() => setShowRegisterForm(true)}
            >
              <Ionicons name="add" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        )}
      </LinearGradient>

      {/* Search Bar */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, ID, or email..."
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

      {/* Selection Mode Hint */}
      {!selectionMode && salesmen.length > 0 && (
        <View style={styles.hintContainer}>
          <Ionicons name="information-circle-outline" size={14} color="#888" />
          <Text style={styles.hintText}>Long press to select and delete salesmen</Text>
        </View>
      )}

      {/* Salesmen List */}
      <FlatList
        data={filteredSalesmen}
        renderItem={renderSalesmanCard}
        keyExtractor={(item) => item.id}
        extraData={[selectionMode, selectedSalesmen]}
        contentContainerStyle={[styles.listContent, filteredSalesmen.length === 0 && styles.listContentEmpty]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading && salesmen.length > 0} onRefresh={refreshData} colors={['#d32f2f']} />
        }
        ListEmptyComponent={
          loadingSalesmen ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color="#d32f2f" />
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={64} color="#ccc" />
              <Text style={styles.emptyText}>No salesmen found</Text>
            </View>
          )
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  headerContent: {
    flex: 1,
  },
  headerAddBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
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
  // Selection mode header styles
  selectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  selectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selectionHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectionCount: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  headerIconBtn: {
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
  // Hint styles
  hintContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 6,
  },
  hintText: {
    fontSize: 12,
    color: '#888',
  },
  searchWrapper: {
    paddingHorizontal: 16,
    paddingTop: 16,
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
  listContentEmpty: {
    flexGrow: 1,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  salesmanCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  salesmanCardSelected: {
    backgroundColor: '#ffebee',
    borderWidth: 1,
    borderColor: '#d32f2f',
  },
  checkboxContainer: {
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#d32f2f',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#d32f2f',
    borderColor: '#d32f2f',
  },
  cardContent: {
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#d32f2f',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  salesmanInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  salesmanName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1a1a2e',
    flex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  salesmanId: {
    fontSize: 13,
    color: '#666',
    marginBottom: 6,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  contactText: {
    fontSize: 12,
    color: '#666',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#f0f2f5',
    marginVertical: 14,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statContent: {
    alignItems: 'flex-start',
  },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#f0f2f5',
  },
  toggleStatusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginTop: 14,
    gap: 6,
  },
  toggleStatusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 12,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  formContent: {
    padding: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a2e',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e8ecf4',
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingLeft: 12,
    fontSize: 15,
    color: '#1a1a2e',
  },
  dropdownWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#e8ecf4',
    gap: 12,
  },
  dropdownText: {
    flex: 1,
    fontSize: 15,
    color: '#1a1a2e',
  },
  dropdownPlaceholder: {
    color: '#999',
  },
  addButton: {
    backgroundColor: '#d32f2f',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  // Distribution Modal Styles
  modalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    width: '100%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  modalListContent: {
    padding: 20,
  },
  modalListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#f5f7fa',
  },
  modalListItemActive: {
    backgroundColor: '#ffebee',
    borderWidth: 1,
    borderColor: '#d32f2f',
  },
  modalIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  modalIconActive: {
    backgroundColor: '#d32f2f',
  },
  modalItemText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  modalItemTextActive: {
    color: '#d32f2f',
  },
  modalEmptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyStateText: {
    color: '#999',
    marginTop: 10,
  },
});
