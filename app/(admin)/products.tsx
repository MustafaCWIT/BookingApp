import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  Image,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdmin } from '../../contexts/AdminContext';
import { supabase } from '../../lib/supabase';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import Papa from 'papaparse';

interface Product {
  id: string;
  name: string;
  productCode: string;
  price: number;
  imageUrl: string | null;
  category: string;
  stock: number;
  isActive: boolean;
  createdAt: string;
  distributionId: string;
}

interface NewProductData {
  name: string;
  productCode: string;
  price: number;
  category: string;
  stock: number;
  imageUrl?: string;
  distributionId: string;
}

const DEFAULT_CATEGORIES = [
  'Electronics',
  'Clothing',
  'Food & Beverages',
  'Home & Kitchen',
  'Health & Beauty',
  'Sports & Outdoors',
  'Books & Stationery',
  'Toys & Games',
  'Automotive',
  'Other',
];

const formatCurrency = (amount: number) => {
  return `Rs. ${amount.toLocaleString('en-IN')}`;
};

export default function ProductsScreen() {
  const insets = useSafeAreaInsets();
  const { distributions, loadingProducts: contextLoadingProducts, stats, refreshData } = useAdmin();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [filterDistributionId, setFilterDistributionId] = useState<string>('all');

  // Add Product Modal state
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newProductCode, setNewProductCode] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('');
  const [newProductStock, setNewProductStock] = useState('');
  const [newProductDistributionId, setNewProductDistributionId] = useState('');
  const [productImage, setProductImage] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Category dropdown state
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [distModalVisible, setDistModalVisible] = useState(false);
  const [categorySearchQuery, setCategorySearchQuery] = useState('');
  const [filterDistModalVisible, setFilterDistModalVisible] = useState(false);

  // Selection state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // Get unique categories from existing products + default categories
  const existingCategories = [...new Set(products.map(p => p.category).filter(Boolean))];
  const allCategories = [...new Set([...DEFAULT_CATEGORIES, ...existingCategories])].sort();

  // Build dynamic category tabs with counts - only show categories that have products
  const categoryTabs = useMemo(() => {
    // Get products filtered by distribution first (if a distribution filter is active)
    const distributionFilteredProducts = filterDistributionId !== 'all'
      ? products.filter(p => p.distributionId === filterDistributionId)
      : products;

    // Get unique categories from the filtered products
    const uniqueCategories = [...new Set(distributionFilteredProducts.map(p => p.category).filter(Boolean))].sort();

    // Build tabs with counts
    const tabs = [
      { key: 'all', label: 'All', count: distributionFilteredProducts.length },
      ...uniqueCategories.map(category => ({
        key: category,
        label: category,
        count: distributionFilteredProducts.filter(p => p.category === category).length,
      })),
    ];

    return tabs;
  }, [products, filterDistributionId]);

  // Filter categories for dropdown
  const filteredCategories = categorySearchQuery.trim()
    ? allCategories.filter(c => c.toLowerCase().includes(categorySearchQuery.toLowerCase()))
    : allCategories;

  // Reset selected category if it no longer exists in the filtered tabs
  useEffect(() => {
    if (selectedCategory !== 'all') {
      const categoryExists = categoryTabs.some(tab => tab.key === selectedCategory);
      if (!categoryExists) {
        setSelectedCategory('all');
      }
    }
  }, [categoryTabs, selectedCategory]);

  useEffect(() => {
    fetchProducts();
  }, []);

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
      if (Platform.OS === 'web' && result.assets[0].file) {
        
        csvString = await result.assets[0].file.text();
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

          // 1. Fetch current distributions for mapping numeric dist_id to UUID
          const { data: distributionsMap, error: distMapError } = await supabase
            .from('distributions')
            .select('id, dist_id');

          if (distMapError) {
            Alert.alert('Import Error', 'Could not fetch distribution mapping. Please try again.');
            setIsImporting(false);
            return;
          }

          // Create a lookup object: { numeric_dist_id: uuid_id }
          const distLookup: Record<number, string> = {};
          distributionsMap?.forEach((d: any) => {
            if (d.dist_id !== null) distLookup[d.dist_id] = d.id;
          });

          // 2. Map CSV headers to database columns
          const productsToInsert = rawData.map(row => {
            const numericDistId = (row.dist_id || row.Dist_ID) ? Number(row.dist_id || row.Dist_ID) : null;

            // Resolve the UUID distribution_id
            const uuidLink = (numericDistId !== null && distLookup[numericDistId])
              ? distLookup[numericDistId]
              : (row.distribution_id || (filterDistributionId !== 'all' ? filterDistributionId : null));

            // SAFE PRICE PARSING: Remove any currency symbols/commas and default to 0 if invalid
            const rawPrice = (row.price || row.Price || '0').toString().replace(/[^\d.]/g, '');
            const parsedPrice = parseFloat(rawPrice) || 0;

            // SAFE STOCK PARSING
            const rawStock = (row.stock || row.Stock || '0').toString().replace(/[^\d]/g, '');
            const parsedStock = parseInt(rawStock, 10) || 0;

            return {
              name: (row.name || row.Name || 'Unnamed Product').toString(),
              product_code: (row.product_code || row['Product Code'] || row.code || row.Code || 'MISSING_CODE').toString(),
              price: parsedPrice,
              category: row.category || row.Category || 'Uncategorized',
              stock: parsedStock,
              distribution_id: uuidLink,
              product_id: (row.product_id || row.Product_ID) ? Number(row.product_id || row.Product_ID) : null,
              dist_id: numericDistId,
              image_url: (row.image_url === 'NULL' || !row.image_url) ? null : row.image_url,
              is_active: true
            };
          }).filter(p => p.name && p.product_code && p.distribution_id);

          if (productsToInsert.length === 0) {
            Alert.alert('Error', 'No valid products found in CSV. Ensure headers match (name, product_code, price, etc.)');
            setIsImporting(false);
            return;
          }

          const { error } = await supabase
            .from('products')
            .insert(productsToInsert);

          if (error) {
            Alert.alert('Import Failed', error.message);
          } else {
            Alert.alert('Success', `Imported ${productsToInsert.length} products successfully!`);
            fetchProducts();
            refreshData();
          }
          setIsImporting(false);
        },
        error: (parseError: any) => {
          Alert.alert('Error', 'Failed to parse CSV: ' + parseError.message);
          setIsImporting(false);
        }
      });
    } catch (error: any) {
      Alert.alert('Error', 'An unexpected error occurred during import');
      setIsImporting(false);
    }
  };

  const fetchProducts = async () => {
    try {
      setLoading(true);

      // Fetch all products with pagination to avoid Supabase 1000 row limit
      let allData: any[] = [];
      let from = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from('products')
          .select('*')
          .order('created_at', { ascending: false })
          .range(from, from + pageSize - 1);

        if (error) {
          return;
        }

        if (data && data.length > 0) {
          allData = [...allData, ...data];
          from += pageSize;
          hasMore = data.length === pageSize;
        } else {
          hasMore = false;
        }
      }

      if (allData.length > 0) {
        const mappedProducts: Product[] = allData.map((product: any) => ({
          id: product.id,
          name: product.name,
          productCode: product.product_code,
          price: Number(product.price),
          imageUrl: product.image_url,
          category: product.category || 'Uncategorized',
          stock: product.stock || 0,
          isActive: product.is_active,
          createdAt: product.created_at,
          distributionId: product.distribution_id,
        }));
        setProducts(mappedProducts);
      }
    } catch (error) {

      Alert.alert('Error', 'Failed to fetch products');
    } finally {
      setLoading(false);
    }
  };

  const toggleProductSelection = useCallback((productId: string) => {
    setSelectedProducts((prev: Set<string>) => {
      const newSet = new Set(prev);
      if (newSet.has(productId)) {
        newSet.delete(productId);
      } else {
        newSet.add(productId);
      }
      if (newSet.size === 0) {
        setSelectionMode(false);
      }
      return newSet;
    });
  }, []);

  // Filter products using useMemo for performance and consistency
  const filteredProducts = useMemo(() => {
    let filtered = products;

    if (filterDistributionId !== 'all') {
      filtered = filtered.filter(p => p.distributionId === filterDistributionId);
    }

    if (selectedCategory !== 'all') {
      filtered = filtered.filter(p => p.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(query) ||
        p.productCode.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [products, filterDistributionId, selectedCategory, searchQuery]);

  const selectAllFiltered = () => {
    const allIds = filteredProducts.map(p => p.id);
    setSelectedProducts(new Set(allIds));
    if (allIds.length > 0) {
      setSelectionMode(true);
    }
  };

  const clearSelection = () => {
    setSelectedProducts(new Set());
    setSelectionMode(false);
  };

  const handleDeleteSelected = () => {
    if (selectedProducts.size === 0) return;

    Alert.alert(
      'Delete Products',
      `Are you sure you want to delete ${selectedProducts.size} product${selectedProducts.size > 1 ? 's' : ''}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              const { error } = await supabase
                .from('products')
                .delete()
                .in('id', Array.from(selectedProducts));

              if (error) throw error;

              setProducts(prev => prev.filter(p => !selectedProducts.has(p.id)));
              refreshData();
              Alert.alert('Success', `${selectedProducts.size} product${selectedProducts.size > 1 ? 's' : ''} deleted successfully`);
              clearSelection();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete products. Please try again.');
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  const isSelected = (productId: string) => selectedProducts.has(productId);

  // Image picker
  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant permission to access your photos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled) {
        setProductImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const uploadImage = async (uri: string): Promise<string> => {
    try {
      setIsUploading(true);
      const response = await fetch(uri);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();

      const fileExt = uri.split('.').pop() || 'jpg';
      const fileName = `product_${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `products/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('bookingApp')
        .upload(filePath, arrayBuffer, {
          contentType: blob.type || 'image/jpeg',
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data } = supabase.storage
        .from('bookingApp')
        .getPublicUrl(filePath);

      return data.publicUrl;
    } catch (error) {

      throw error;
    } finally {
      setIsUploading(false);
    }
  };

  const addProduct = async (productData: NewProductData) => {
    try {
      const { data, error } = await supabase
        .from('products')
        .insert([{
          name: productData.name,
          product_code: productData.productCode,
          price: productData.price,
          category: productData.category,
          stock: productData.stock,
          image_url: productData.imageUrl || null,
          is_active: true,
          distribution_id: productData.distributionId,
        }])
        .select()
        .single();

      if (error) throw error;

      const newProduct: Product = {
        id: data.id,
        name: data.name,
        productCode: data.product_code,
        price: data.price,
        imageUrl: data.image_url,
        category: data.category || 'Uncategorized',
        stock: data.stock || 0,
        isActive: data.is_active,
        createdAt: data.created_at,
        distributionId: data.distribution_id,
      };

      setProducts(prev => [newProduct, ...prev]);
    } catch (error) {

      throw error;
    }
  };

  const formatCurrency = useCallback((amount: number) => {
    return `Rs ${amount.toLocaleString()}`;
  }, []);

  const resetAddForm = () => {
    setNewProductName('');
    setNewProductCode('');
    setNewProductPrice('');
    setNewProductCode('');
    setNewProductPrice('');
    setNewProductCategory('');
    setNewProductStock('');
    setNewProductDistributionId('');
    setProductImage(null);
  };

  const handleAddProduct = async () => {
    if (!newProductName.trim()) {
      Alert.alert('Error', 'Product name is required');
      return;
    }
    if (!newProductCode.trim()) {
      Alert.alert('Error', 'Product code is required');
      return;
    }
    if (!newProductPrice.trim() || isNaN(Number(newProductPrice))) {
      Alert.alert('Error', 'Valid price is required');
      return;
    }
    if (!newProductDistributionId) {
      Alert.alert('Error', 'Please select a distribution');
      return;
    }

    setIsAdding(true);
    try {
      let imageUrl: string | undefined;

      // Upload image if selected
      if (productImage) {
        imageUrl = await uploadImage(productImage);
      }

      await addProduct({
        name: newProductName.trim(),
        productCode: newProductCode.trim(),
        price: Number(newProductPrice),
        category: newProductCategory.trim() || 'Uncategorized',
        stock: Number(newProductStock) || 0,
        imageUrl,
        distributionId: newProductDistributionId,
      });
      refreshData();
      Alert.alert('Success', 'Product added successfully');
      setAddModalVisible(false);
      resetAddForm();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add product. Please try again.');
    } finally {
      setIsAdding(false);
    }
  };

  const toggleProductStatus = useCallback(async (product: Product) => {
    try {
      const newStatus = !product.isActive;
      const { error } = await supabase
        .from('products')
        .update({ is_active: newStatus })
        .eq('id', product.id);

      if (error) throw error;

      setProducts(prev =>
        prev.map(p =>
          p.id === product.id ? { ...p, isActive: newStatus } : p
        )
      );

      Alert.alert('Success', `Product ${newStatus ? 'activated' : 'deactivated'} successfully`);
    } catch (error) {

      Alert.alert('Error', 'Failed to update product status');
    }
  }, []);

  const renderProductCard = useCallback(({ item }: { item: Product }) => (
    <TouchableOpacity
      style={[
        styles.productCard,
        !item.isActive && styles.productCardInactive,
        isSelected(item.id) && styles.productCardSelected
      ]}
      onPress={() => {
        if (selectionMode) {
          toggleProductSelection(item.id);
        }
      }}
      onLongPress={() => {
        if (!selectionMode) {
          setSelectionMode(true);
          toggleProductSelection(item.id);
        }
      }}
      activeOpacity={selectionMode ? 0.7 : 0.9}
    >
      {selectionMode && (
        <View style={styles.checkboxContainer}>
          <View style={[styles.checkbox, isSelected(item.id) && styles.checkboxSelected]}>
            {isSelected(item.id) && (
              <Ionicons name="checkmark" size={14} color="#fff" />
            )}
          </View>
        </View>
      )}
      <View style={styles.productImageContainer}>
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={styles.productImage} />
        ) : (
          <View style={styles.productImagePlaceholder}>
            <Ionicons name="cube-outline" size={32} color="#ccc" />
          </View>
        )}
      </View>
      <View style={styles.productInfo}>
        <View style={styles.productHeader}>
          <Text style={styles.productName} numberOfLines={1}>{item.name}</Text>
          {!selectionMode && (
            <View style={[styles.statusBadge, item.isActive ? styles.activeBadge : styles.inactiveBadge]}>
              <Text style={[styles.statusText, item.isActive ? styles.activeText : styles.inactiveText]}>
                {item.isActive ? 'Active' : 'Inactive'}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.productCode}>{item.productCode}</Text>
        <View style={styles.productDetails}>
          <View style={styles.detailItem}>
            <Ionicons name="pricetag-outline" size={14} color="#666" />
            <Text style={styles.detailText}>{item.category}</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="layers-outline" size={14} color="#666" />
            <Text style={styles.detailText}>Stock: {item.stock}</Text>
          </View>
        </View>
        {item.distributionId && (
          <View style={styles.detailRow}>
            <View style={styles.distributionBadge}>
              <Ionicons name="business-outline" size={12} color="#00796b" />
              <Text style={styles.distributionText} numberOfLines={1}>
                {distributions.find(d => d.id === item.distributionId)?.name || 'Unknown Dist.'}
              </Text>
            </View>
          </View>
        )}
        <View style={styles.productFooter}>
          <Text style={styles.productPrice}>{formatCurrency(item.price)}</Text>
          {!selectionMode && (
            <TouchableOpacity
              style={[styles.toggleBtn, item.isActive ? styles.deactivateBtn : styles.activateBtn]}
              onPress={() => toggleProductStatus(item)}
            >
              <Ionicons
                name={item.isActive ? 'close-circle-outline' : 'checkmark-circle-outline'}
                size={18}
                color={item.isActive ? '#f44336' : '#4caf50'}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  ), [selectionMode, selectedProducts, distributions, toggleProductSelection, toggleProductStatus, formatCurrency]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
        {selectionMode ? (
          <View style={styles.selectionHeader}>
            <TouchableOpacity onPress={clearSelection} style={styles.headerActionBtn}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.selectionCount}>{selectedProducts.size} Selected</Text>
            <View style={styles.selectionActions}>
              <TouchableOpacity onPress={selectAllFiltered} style={styles.headerActionBtn}>
                <Ionicons name="checkmark-done" size={22} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleDeleteSelected}
                style={[styles.headerActionBtn, styles.deleteBtn]}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="trash" size={20} color="#fff" />
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.headerRow}>
            <View style={styles.headerContent}>
              <Text style={styles.headerTitle}>Products</Text>
              <Text style={styles.headerSubtitle}>{stats.totalProducts} Total Products</Text>
            </View>
            <TouchableOpacity
              style={[styles.headerAddBtn, { marginRight: 8, backgroundColor: 'rgba(255,255,255,0.2)' }]}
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
              onPress={() => setAddModalVisible(true)}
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
            placeholder="Search products..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
          />
          {searchQuery.trim().length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={styles.filterBtn}
          onPress={() => setFilterDistModalVisible(true)}
        >
          <Ionicons name="filter" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Active Filter Badge */}
      {filterDistributionId !== 'all' && (
        <View style={styles.activeFilterContainer}>
          <Text style={styles.activeFilterText}>
            Filtering by: {distributions.find(d => d.id === filterDistributionId)?.name}
          </Text>
          <TouchableOpacity onPress={() => setFilterDistributionId('all')}>
            <Ionicons name="close-circle" size={16} color="#d32f2f" />
          </TouchableOpacity>
        </View>
      )}

      {/* Category Filter */}
      <View style={styles.categoryWrapper}>
        <FlatList
          horizontal
          data={categoryTabs}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryContainer}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.categoryTab, selectedCategory === item.key && styles.categoryTabActive]}
              onPress={() => setSelectedCategory(item.key)}
            >
              <Text style={[styles.categoryText, selectedCategory === item.key && styles.categoryTextActive]}>
                {item.label}
              </Text>
              <View style={[styles.categoryBadge, selectedCategory === item.key && styles.categoryBadgeActive]}>
                <Text style={[styles.categoryBadgeText, selectedCategory === item.key && styles.categoryBadgeTextActive]}>
                  {item.count}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Products List */}
      <FlatList
        data={filteredProducts}
        renderItem={renderProductCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.productsList, filteredProducts.length === 0 && styles.productsListEmpty]}
        showsVerticalScrollIndicator={false}
        extraData={selectedProducts}
        refreshControl={
          <RefreshControl refreshing={loading && products.length > 0} onRefresh={fetchProducts} colors={['#d32f2f']} />
        }
        ListEmptyComponent={
          (loading || contextLoadingProducts) && products.length === 0 ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color="#d32f2f" />
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="cube-outline" size={64} color="#ccc" />
              <Text style={styles.emptyText}>No products found</Text>
            </View>
          )
        }
        // Performance optimizations
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        windowSize={5}
        initialNumToRender={8}
        updateCellsBatchingPeriod={50}
      />

      {/* Add Product Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={addModalVisible}
        onRequestClose={() => {
          setAddModalVisible(false);
          resetAddForm();
        }}
        statusBarTranslucent={true}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.addModalContainer}>
            <View style={styles.addModalHeader}>
              <Text style={styles.addModalTitle}>Add New Product</Text>
              <TouchableOpacity onPress={() => {
                setAddModalVisible(false);
                resetAddForm();
              }}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.addModalContent} showsVerticalScrollIndicator={false}>
              {/* Product Image Picker */}
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <Ionicons name="image" size={20} color="#d32f2f" />
                  <Text style={styles.cardTitle}>Product Image</Text>
                </View>

                <TouchableOpacity style={styles.imagePickerBtn} onPress={pickImage}>
                  {productImage ? (
                    <View style={styles.imagePreviewContainer}>
                      <Image source={{ uri: productImage }} style={styles.imagePreview} />
                      <View style={styles.imageEditOverlay}>
                        <Ionicons name="camera" size={20} color="#fff" />
                        <Text style={styles.imageEditText}>Change</Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <Ionicons name="camera-outline" size={40} color="#666" />
                      <Text style={styles.imagePlaceholderText}>Add Product Photo</Text>
                      <Text style={styles.imagePlaceholderSubText}>Tap to select an image</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              {/* Product Details Card */}
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <Ionicons name="cube" size={20} color="#d32f2f" />
                  <Text style={styles.cardTitle}>Product Details</Text>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Product Name *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="cube-outline" size={20} color="#999" />
                    <TextInput
                      style={styles.modalInput}
                      placeholder="Enter product name"
                      placeholderTextColor="#999"
                      value={newProductName}
                      onChangeText={setNewProductName}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Product Code *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="barcode-outline" size={20} color="#999" />
                    <TextInput
                      style={styles.modalInput}
                      placeholder="Enter unique product code"
                      placeholderTextColor="#999"
                      value={newProductCode}
                      onChangeText={setNewProductCode}
                      autoCapitalize="characters"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Price (Rs) *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="cash-outline" size={20} color="#999" />
                    <TextInput
                      style={styles.modalInput}
                      placeholder="Enter price"
                      placeholderTextColor="#999"
                      value={newProductPrice}
                      onChangeText={setNewProductPrice}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Distribution *</Text>
                  <TouchableOpacity
                    style={styles.dropdownWrapper}
                    onPress={() => setDistModalVisible(true)}
                  >
                    <Ionicons name="business-outline" size={20} color="#999" />
                    <Text style={[styles.dropdownText, !newProductDistributionId && styles.dropdownPlaceholder]}>
                      {newProductDistributionId
                        ? distributions.find(d => d.id === newProductDistributionId)?.name
                        : 'Select distribution'}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#999" />
                  </TouchableOpacity>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Category</Text>
                  <TouchableOpacity
                    style={styles.dropdownWrapper}
                    onPress={() => setCategoryModalVisible(true)}
                  >
                    <Ionicons name="pricetag-outline" size={20} color="#999" />
                    <Text style={[styles.dropdownText, !newProductCategory && styles.dropdownPlaceholder]}>
                      {newProductCategory || 'Select category'}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#999" />
                  </TouchableOpacity>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Stock Quantity</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="layers-outline" size={20} color="#999" />
                    <TextInput
                      style={styles.modalInput}
                      placeholder="Enter stock quantity"
                      placeholderTextColor="#999"
                      value={newProductStock}
                      onChangeText={setNewProductStock}
                      keyboardType="numeric"
                    />
                  </View>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.addButton, (isAdding || isUploading) && styles.addButtonDisabled]}
                onPress={handleAddProduct}
                disabled={isAdding || isUploading}
              >
                {(isAdding || isUploading) ? (
                  <View style={styles.addButtonLoading}>
                    <ActivityIndicator size="small" color="#fff" />
                    <Text style={styles.addButtonText}>
                      {isUploading ? 'Uploading Image...' : 'Adding Product...'}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.addButtonText}>Add Product</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Category Selection Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={categoryModalVisible}
        onRequestClose={() => {
          setCategoryModalVisible(false);
          setCategorySearchQuery('');
        }}
        statusBarTranslucent={true}
      >
        <View style={styles.categoryModalOverlay}>
          <View style={styles.categoryModalContainer}>
            <View style={styles.categoryModalHeader}>
              <Text style={styles.categoryModalTitle}>Select Category</Text>
              <TouchableOpacity onPress={() => {
                setCategoryModalVisible(false);
                setCategorySearchQuery('');
              }}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            {/* Search Box */}
            <View style={styles.categorySearchBox}>
              <Ionicons name="search" size={18} color="#999" />
              <TextInput
                style={styles.categorySearchInput}
                placeholder="Search or add new category..."
                placeholderTextColor="#999"
                value={categorySearchQuery}
                onChangeText={setCategorySearchQuery}
                autoCapitalize="words"
              />
              {categorySearchQuery.trim().length > 0 && (
                <TouchableOpacity onPress={() => setCategorySearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color="#999" />
                </TouchableOpacity>
              )}
            </View>

            {/* Add Custom Category Option */}
            {categorySearchQuery.trim() && !allCategories.includes(categorySearchQuery.trim()) && (
              <TouchableOpacity
                style={styles.addCategoryItem}
                onPress={() => {
                  setNewProductCategory(categorySearchQuery.trim());
                  setCategoryModalVisible(false);
                  setCategorySearchQuery('');
                }}
              >
                <View style={styles.addCategoryIcon}>
                  <Ionicons name="add" size={20} color="#d32f2f" />
                </View>
                <Text style={styles.addCategoryText}>Add "{categorySearchQuery.trim()}"</Text>
              </TouchableOpacity>
            )}

            {/* Category List */}
            <FlatList
              data={filteredCategories}
              keyExtractor={(item) => item}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.categoryListContent}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.categoryListItem,
                    newProductCategory === item && styles.categoryListItemActive
                  ]}
                  onPress={() => {
                    setNewProductCategory(item);
                    setCategoryModalVisible(false);
                    setCategorySearchQuery('');
                  }}
                >
                  <View style={[
                    styles.categoryAvatar,
                    newProductCategory === item && styles.categoryAvatarActive
                  ]}>
                    <Ionicons
                      name="pricetag"
                      size={16}
                      color={newProductCategory === item ? '#fff' : '#666'}
                    />
                  </View>
                  <Text style={[
                    styles.categoryListItemText,
                    newProductCategory === item && styles.categoryListItemTextActive
                  ]}>
                    {item}
                  </Text>
                  {newProductCategory === item && (
                    <Ionicons name="checkmark-circle" size={24} color="#d32f2f" />
                  )}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={styles.categoryEmptyState}>
                  <Ionicons name="pricetag-outline" size={48} color="#ccc" />
                  <Text style={styles.categoryEmptyText}>No categories found</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>

      {/* Distribution Selection Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={distModalVisible}
        onRequestClose={() => setDistModalVisible(false)}
        statusBarTranslucent={true}
      >
        <View style={styles.categoryModalOverlay}>
          <View style={styles.categoryModalContainer}>
            <View style={styles.categoryModalHeader}>
              <Text style={styles.categoryModalTitle}>Select Distribution</Text>
              <TouchableOpacity onPress={() => setDistModalVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={distributions.filter(d => d.isActive)}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.categoryListContent}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.categoryListItem,
                    newProductDistributionId === item.id && styles.categoryListItemActive
                  ]}
                  onPress={() => {
                    setNewProductDistributionId(item.id);
                    setDistModalVisible(false);
                  }}
                >
                  <View style={[
                    styles.categoryAvatar,
                    newProductDistributionId === item.id && styles.categoryAvatarActive
                  ]}>
                    <Ionicons
                      name="business"
                      size={16}
                      color={newProductDistributionId === item.id ? '#fff' : '#666'}
                    />
                  </View>
                  <View>
                    <Text style={[
                      styles.categoryListItemText,
                      newProductDistributionId === item.id && styles.categoryListItemTextActive
                    ]}>
                      {item.name}
                    </Text>
                    <Text style={{ fontSize: 12, color: newProductDistributionId === item.id ? '#eee' : '#999' }}>
                      {item.code}
                    </Text>
                  </View>
                  {newProductDistributionId === item.id && (
                    <Ionicons name="checkmark-circle" size={24} color="#d32f2f" />
                  )}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={styles.categoryEmptyState}>
                  <Ionicons name="business-outline" size={48} color="#ccc" />
                  <Text style={styles.categoryEmptyText}>No active distributions found</Text>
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
        visible={filterDistModalVisible}
        onRequestClose={() => setFilterDistModalVisible(false)}
        statusBarTranslucent={true}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setFilterDistModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter by Distribution</Text>
              <TouchableOpacity onPress={() => setFilterDistModalVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 400 }}>
              <TouchableOpacity
                style={[styles.modalListItem, filterDistributionId === 'all' && styles.modalListItemActive]}
                onPress={() => {
                  setFilterDistributionId('all');
                  setFilterDistModalVisible(false);
                }}
              >
                <Text style={[styles.modalItemText, filterDistributionId === 'all' && styles.modalItemTextActive]}>
                  All Distributions
                </Text>
                {filterDistributionId === 'all' && <Ionicons name="checkmark" size={20} color="#d32f2f" />}
              </TouchableOpacity>
              {distributions.map(dist => (
                <TouchableOpacity
                  key={dist.id}
                  style={[styles.modalListItem, filterDistributionId === dist.id && styles.modalListItemActive]}
                  onPress={() => {
                    setFilterDistributionId(dist.id);
                    setFilterDistModalVisible(false);
                  }}
                >
                  <Text style={[styles.modalItemText, styles.modalItemTextFlex, filterDistributionId === dist.id && styles.modalItemTextActive]}>
                    {dist.name}
                  </Text>
                  {filterDistributionId === dist.id && <Ionicons name="checkmark" size={20} color="#d32f2f" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

    </View >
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
  },
  searchWrapper: {
    paddingHorizontal: 16,
    paddingTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchBox: {
    flex: 1,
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
  categoryWrapper: {
    backgroundColor: '#f5f7fa',
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e8ecf4',
  },
  categoryContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e8ecf4',
    gap: 6,
  },
  categoryTabActive: {
    backgroundColor: '#d32f2f',
    borderColor: '#d32f2f',
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555',
  },
  categoryTextActive: {
    color: '#fff',
  },
  categoryBadge: {
    backgroundColor: '#e8ecf4',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 24,
    alignItems: 'center',
  },
  categoryBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#666',
  },
  categoryBadgeTextActive: {
    color: '#fff',
  },
  productsList: {
    padding: 16,
    paddingBottom: 100,
  },
  productsListEmpty: {
    flexGrow: 1,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  productCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  productCardInactive: {
    opacity: 0.6,
  },
  productImageContainer: {
    width: 80,
    height: 80,
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 12,
  },
  productImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  productImagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  productInfo: {
    flex: 1,
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  productName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  activeBadge: {
    backgroundColor: '#e8f5e9',
  },
  inactiveBadge: {
    backgroundColor: '#ffebee',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  activeText: {
    color: '#4caf50',
  },
  inactiveText: {
    color: '#f44336',
  },
  productCode: {
    fontSize: 12,
    color: '#888',
    marginBottom: 6,
  },
  productDetails: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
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
  detailRow: {
    width: '100%',
    marginTop: 4,
  },
  distributionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e1f5fe',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
    gap: 4,
  },
  distributionText: {
    fontSize: 10,
    color: '#0288d1',
    fontWeight: '500',
  },
  productFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#d32f2f',
  },
  toggleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activateBtn: {
    backgroundColor: '#e8f5e9',
  },
  deactivateBtn: {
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  addModalContainer: {
    backgroundColor: '#f5f7fa',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '92%',
  },
  addModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e8ecf4',
  },
  addModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  addModalContent: {
    flex: 1,
    padding: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  imagePickerBtn: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  imagePreviewContainer: {
    position: 'relative',
    height: 180,
  },
  imagePreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imageEditOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 8,
  },
  imageEditText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  imagePlaceholder: {
    height: 150,
    backgroundColor: '#f5f7fa',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e8ecf4',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  imagePlaceholderText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  imagePlaceholderSubText: {
    fontSize: 12,
    color: '#999',
  },
  inputGroup: {
    marginBottom: 16,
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
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#e8ecf4',
    gap: 10,
  },
  modalInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    color: '#1a1a2e',
  },
  dropdownWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#e8ecf4',
    gap: 10,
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
    marginBottom: 40,
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  // Category Modal Styles
  categoryModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  categoryModalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '70%',
  },
  categoryModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e8ecf4',
  },
  categoryModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  categorySearchBox: {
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
  categorySearchInput: {
    flex: 1,
    fontSize: 15,
  },
  // Filter Styles
  filterBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#d32f2f',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  activeFilterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffebee',
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    alignSelf: 'flex-start',
    gap: 8,
  },
  activeFilterText: {
    color: '#c62828',
    fontSize: 12,
    fontWeight: '600',
  },

  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '60%',
    paddingBottom: 20,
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

  modalListItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f7fa',
  },
  modalListItemActive: {
    backgroundColor: '#fff0f0',
  },
  modalItemText: {
    fontSize: 16,
    color: '#333',
  },
  modalItemTextFlex: {
    flex: 1,
  },
  modalItemTextActive: {
    color: '#d32f2f',
    fontWeight: '600',
  },

  addCategoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e8ecf4',
    backgroundColor: '#fff5f5',
  },
  addCategoryIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ffebee',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  addCategoryText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#d32f2f',
  },
  categoryListContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  categoryListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginTop: 8,
    backgroundColor: '#fff',
  },
  categoryListItemActive: {
    backgroundColor: '#ffebee',
  },
  categoryAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  categoryAvatarActive: {
    backgroundColor: '#d32f2f',
  },
  categoryListItemText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: '#1a1a2e',
  },
  categoryListItemTextActive: {
    color: '#d32f2f',
    fontWeight: '600',
  },
  categoryEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  categoryEmptyText: {
    fontSize: 14,
    color: '#999',
    marginTop: 12,
  },
  selectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 8,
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
  productCardSelected: {
    backgroundColor: '#ffebee',
    borderWidth: 1,
    borderColor: '#d32f2f',
  },
  checkboxContainer: {
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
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
});
