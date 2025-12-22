import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
  Image,
  Modal,
  StatusBar,
  Animated,
  Dimensions,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart, Product, CartItem } from '../../contexts/CartContext';
import { useOrders } from '../../contexts/OrdersContext';
import { useRouter, useNavigation } from 'expo-router';
import * as Location from 'expo-location';
import { isWithinRadius, formatDistance, calculateDistance } from '../../utils/locationUtils';

const { width, height } = Dimensions.get('window');

interface Store {
  id: string;
  name: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
}

// Product and CartItem are imported from CartContext

// Sample data with location coordinates (Lahore, Pakistan coordinates)
const stores: Store[] = [
  { id: '1', name: 'Al-Madina Store', address: 'Main Market, Lahore', phone: '0300-1234567', latitude: 31.5497, longitude: 74.3436 },
  { id: '2', name: 'City Mart', address: 'DHA Phase 5', phone: '0300-2345678', latitude: 31.4700, longitude: 74.4090 },
  { id: '3', name: 'Super Save', address: 'Gulberg III', phone: '0300-3456789', latitude: 31.5204, longitude: 74.3587 },
  { id: '4', name: 'Khan Brothers', address: 'Model Town', phone: '0300-4567890', latitude: 31.4826, longitude: 74.3031 },
  { id: '5', name: 'Quick Shop', address: 'Johar Town', phone: '0300-5678901', latitude: 31.4697, longitude: 74.2721 },
  { id: '6', name: 'Family Mart', address: 'Bahria Town', phone: '0300-6789012', latitude: 31.3676, longitude: 74.1951 },
  { id: '7', name: 'Grocery Palace', address: 'Garden Town', phone: '0300-7890123', latitude: 31.5056, longitude: 74.3370 },
  { id: '8', name: 'Daily Needs', address: 'Faisal Town', phone: '0300-8901234', latitude: 31.4897, longitude: 74.2703 },
  { id: '9', name: 'Dastgeer', address: '29 C-1 Ghalib Rd, Block C1 Block C 1 Gulberg III, Lahore, 54660, Pakistan', phone: '0300-9012345', latitude: 31.51336756259097, longitude: 74.34978207370996 },
  { id: '10', name: 'Decent Department Store', address: 'Lahore, Pakistan', phone: '0300-0123456', latitude: 31.519932126081194, longitude: 74.32119184857294 },
  { id: '11', name: 'Jalal Sons', address: 'Lahore, Pakistan', phone: '0300-1123456', latitude: 31.5200, longitude: 74.3500 },
  { id: '12', name: 'Imtiaz', address: 'Lahore, Pakistan', phone: '0300-1223456', latitude: 31.5100, longitude: 74.3400 },
];

const products: Product[] = [
  { id: '1', name: 'Nestle Milk Pack', code: 'NMP-001', price: 250, image: 'https://via.placeholder.com/100/1a73e8/ffffff?text=Milk', category: 'Dairy', stock: 50 },
  { id: '2', name: 'Tapal Danedar Tea', code: 'TDT-002', price: 680, image: 'https://via.placeholder.com/100/4caf50/ffffff?text=Tea', category: 'Beverages', stock: 35 },
  { id: '3', name: 'Dalda Cooking Oil 5L', code: 'DCO-003', price: 2850, image: 'https://via.placeholder.com/100/ff9800/ffffff?text=Oil', category: 'Cooking', stock: 20 },
  { id: '4', name: 'National Salt 800g', code: 'NST-004', price: 85, image: 'https://via.placeholder.com/100/9c27b0/ffffff?text=Salt', category: 'Spices', stock: 100 },
  { id: '5', name: 'Shan Biryani Masala', code: 'SBM-005', price: 120, image: 'https://via.placeholder.com/100/e91e63/ffffff?text=Masala', category: 'Spices', stock: 45 },
  { id: '6', name: 'Surf Excel 1kg', code: 'SEX-006', price: 450, image: 'https://via.placeholder.com/100/2196f3/ffffff?text=Surf', category: 'Home Care', stock: 30 },
  { id: '7', name: 'Lux Soap Pack', code: 'LSP-007', price: 320, image: 'https://via.placeholder.com/100/00bcd4/ffffff?text=Soap', category: 'Personal Care', stock: 60 },
  { id: '8', name: 'Colgate Toothpaste', code: 'CTP-008', price: 180, image: 'https://via.placeholder.com/100/f44336/ffffff?text=Paste', category: 'Personal Care', stock: 40 },
  { id: '9', name: 'Sunridge Atta 10kg', code: 'SAT-009', price: 1650, image: 'https://via.placeholder.com/100/795548/ffffff?text=Atta', category: 'Grocery', stock: 25 },
  { id: '10', name: 'Rafhan Custard', code: 'RCP-010', price: 280, image: 'https://via.placeholder.com/100/ff5722/ffffff?text=Custard', category: 'Desserts', stock: 55 },
];

const categories = ['All', 'Dairy', 'Beverages', 'Cooking', 'Spices', 'Home Care', 'Personal Care', 'Grocery', 'Desserts'];

const ProductSelectionScreen = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const navigation = useNavigation();
  const { cart, addToCart, removeFromCart, updateCartItem, clearCart, getCartTotal, getCartItemQuantity } = useCart();
  const { addOrder } = useOrders();
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [storeModalVisible, setStoreModalVisible] = useState(false);
  const [storeSearch, setStoreSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cartVisible, setCartVisible] = useState(false);
  const cartAnimation = useRef(new Animated.Value(0)).current;

  // Hide bottom tab bar when modals are open
  useEffect(() => {
    const isModalOpen = storeModalVisible || cartVisible;
    navigation.setOptions({
      tabBarStyle: isModalOpen
        ? { display: 'none' }
        : {
            backgroundColor: '#fff',
            borderTopWidth: 1,
            borderTopColor: '#e8ecf4',
            height: 70,
            paddingBottom: 12,
            paddingTop: 8,
          },
    });
  }, [storeModalVisible, cartVisible, navigation]);

  const filteredStores = stores.filter(store =>
    store.name.toLowerCase().includes(storeSearch.trim().toLowerCase()) ||
    store.address.toLowerCase().includes(storeSearch.trim().toLowerCase())
  );

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(productSearch.trim().toLowerCase()) ||
      product.code.toLowerCase().includes(productSearch.trim().toLowerCase());
    const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const formatCurrency = (amount: number) => `Rs ${amount.toLocaleString()}`;

  const updateCart = (product: Product, delta: number) => {
    const currentQuantity = getCartItemQuantity(product.id);
    const newQuantity = currentQuantity + delta;
    
    if (newQuantity <= 0) {
      removeFromCart(product.id);
    } else if (currentQuantity === 0 && delta > 0) {
      addToCart(product, delta);
    } else {
      updateCartItem(product.id, newQuantity);
    }

    // Animate cart
    Animated.sequence([
      Animated.timing(cartAnimation, { toValue: 1, duration: 100, useNativeDriver: true }),
      Animated.timing(cartAnimation, { toValue: 0, duration: 100, useNativeDriver: true }),
    ]).start();
  };

  const cartTotal = getCartTotal();
  const cartItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const [isCheckingLocation, setIsCheckingLocation] = useState(false);

  const handleConfirmOrder = async () => {
    if (!selectedStore || cart.length === 0) {
      return;
    }

    setIsCheckingLocation(true);

    try {
      // Request location permissions
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Location Permission Required',
          'Please enable location access to verify you are at the store location.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Location.requestForegroundPermissionsAsync() },
          ]
        );
        setIsCheckingLocation(false);
        return;
      }

      // Check if location services are enabled
      const isLocationEnabled = await Location.hasServicesEnabledAsync();
      if (!isLocationEnabled) {
        Alert.alert(
          'Location Services Disabled',
          'Please enable location services in your device settings to continue.',
          [{ text: 'OK' }]
        );
        setIsCheckingLocation(false);
        return;
      }

      // Get current location
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const userLat = location.coords.latitude;
      const userLon = location.coords.longitude;
      const storeLat = selectedStore.latitude;
      const storeLon = selectedStore.longitude;

      // Check if user is within 100 meters of the store (geofence radius)
      const GEOFENCE_RADIUS_METERS = 100;
      const isWithinGeofence = isWithinRadius(
        userLat,
        userLon,
        storeLat,
        storeLon,
        GEOFENCE_RADIUS_METERS
      );

      if (!isWithinGeofence) {
        const distanceMeters = calculateDistance(userLat, userLon, storeLat, storeLon);
        const distance = formatDistance(distanceMeters);
        Alert.alert(
          'Location Mismatch',
          `You are not at the store location. You are approximately ${distance} away from ${selectedStore.name}.\n\nPlease be within 100 meters of the store to place an order.`,
          [{ text: 'OK' }]
        );
        setIsCheckingLocation(false);
        return;
      }

      // Location verified - proceed with order creation
      const orderItems = cart.map(item => ({
        productName: item.product.name,
        productCode: item.product.code,
        price: item.product.price,
        quantity: item.quantity,
        lineTotal: item.product.price * item.quantity,
      }));

      // Add order using OrdersContext
      addOrder({
        storeName: selectedStore.name,
        storeAddress: selectedStore.address,
        items: orderItems,
        totalAmount: cartTotal,
        status: 'draft',
      });

      // Clear cart and close modal
      clearCart();
      setCartVisible(false);
      setSelectedStore(null);
      
      Alert.alert('Success', 'Order created successfully!');
      
      // Navigate to home screen
      router.push('/(tabs)/home');
    } catch (error) {
      // console.error('Location error:', error);
      Alert.alert(
        'Location Error',
        'Unable to get your location. Please ensure location services are enabled and try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsCheckingLocation(false);
    }
  };

  const renderStoreSelector = () => (
    <TouchableOpacity
      style={styles.storeSelector}
      onPress={() => setStoreModalVisible(true)}
      activeOpacity={0.8}
    >
      {selectedStore ? (
        <View style={styles.selectedStoreInfo}>
          <View style={styles.storeIconBox}>
            <Ionicons name="storefront" size={22} color="#1a73e8" />
          </View>
          <View style={styles.selectedStoreText}>
            <Text style={styles.selectedStoreName}>{selectedStore.name}</Text>
            <Text style={styles.selectedStoreAddress}>{selectedStore.address}</Text>
          </View>
          <View style={styles.storeActions}>
            <TouchableOpacity
              style={styles.changeStoreBtn}
              onPress={() => setStoreModalVisible(true)}
            >
              <Ionicons name="swap-horizontal" size={18} color="#1a73e8" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.clearStoreBtn}
              onPress={() => {
                setSelectedStore(null);
                clearCart();
              }}
            >
              <Ionicons name="close" size={18} color="#ff5252" />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.placeholderStore}>
          <Ionicons name="storefront-outline" size={24} color="#999" />
          <Text style={styles.placeholderText}>Select a Store</Text>
          <Ionicons name="chevron-down" size={20} color="#999" />
        </View>
      )}
    </TouchableOpacity>
  );

  const renderStoreModal = () => (
    <Modal
      visible={storeModalVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={() => {
        setStoreModalVisible(false);
        setStoreSearch('');
      }}
      statusBarTranslucent={true}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainerWrapper}>
          <View style={styles.storeModal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Store</Text>
            <TouchableOpacity onPress={() => {
              setStoreModalVisible(false);
              setStoreSearch('');
            }}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

            <View style={styles.modalContentWrapper}>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={20} color="#999" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search store name or address..."
                  placeholderTextColor="#999"
                  value={storeSearch}
                  onChangeText={(text) => setStoreSearch(text.trim())}
                />
                {storeSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setStoreSearch('')}>
                    <Ionicons name="close-circle" size={20} color="#999" />
                  </TouchableOpacity>
                )}
              </View>

              <FlatList
                data={filteredStores}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                style={styles.storeList}
                contentContainerStyle={styles.storeListContent}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.storeItem,
                  selectedStore?.id === item.id && styles.storeItemSelected
                ]}
                onPress={() => {
                  // Clear cart if switching to a different store
                  if (selectedStore?.id !== item.id) {
                    clearCart();
                  }
                  setSelectedStore(item);
                  setStoreModalVisible(false);
                  setStoreSearch('');
                }}
              >
                <View style={[
                  styles.storeItemIcon,
                  selectedStore?.id === item.id && styles.storeItemIconSelected
                ]}>
                  <Ionicons
                    name="storefront"
                    size={22}
                    color={selectedStore?.id === item.id ? '#fff' : '#1a73e8'}
                  />
                </View>
                <View style={styles.storeItemInfo}>
                  <Text style={styles.storeItemName}>{item.name}</Text>
                  <View style={styles.storeItemMeta}>
                    <Ionicons name="location-outline" size={12} color="#888" />
                    <Text style={styles.storeItemAddress}>{item.address}</Text>
                  </View>
                  <View style={styles.storeItemMeta}>
                    <Ionicons name="call-outline" size={12} color="#888" />
                    <Text style={styles.storeItemPhone}>{item.phone}</Text>
                  </View>
                </View>
                {selectedStore?.id === item.id && (
                  <Ionicons name="checkmark-circle" size={24} color="#1a73e8" />
                )}
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="storefront-outline" size={48} color="#ccc" />
                <Text style={styles.emptyText}>No stores found</Text>
              </View>
            }
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );

  const renderProductCard = ({ item }: { item: Product }) => {
    const quantity = getCartItemQuantity(item.id);
    const isInCart = quantity > 0;

    return (
      <View style={[styles.productCard, isInCart && styles.productCardInCart]}>
        <Image source={{ uri: item.image }} style={styles.productImage} />
        {isInCart && (
          <View style={styles.inCartBadge}>
            <Ionicons name="cart" size={10} color="#fff" />
          </View>
        )}
        <View style={styles.productInfo}>
          <Text style={styles.productCategory}>{item.category}</Text>
          <Text style={styles.productName} numberOfLines={2}>{item.name}</Text>
          <Text style={styles.productCode}>{item.code}</Text>
          <Text style={styles.productPrice}>{formatCurrency(item.price)}</Text>
          <Text style={styles.productStock}>Stock: {item.stock}</Text>
        </View>

        <View style={styles.quantityControl}>
          {quantity > 0 ? (
            <View style={styles.quantityWrapper}>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => updateCart(item, -1)}
              >
                <Ionicons name="remove" size={18} color="#1a73e8" />
              </TouchableOpacity>
              <Text style={styles.qtyText}>{quantity}</Text>
              <TouchableOpacity
                style={[styles.qtyBtn, styles.qtyBtnPlus]}
                onPress={() => updateCart(item, 1)}
              >
                <Ionicons name="add" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => updateCart(item, 1)}
            >
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.addBtnText}>Add</Text>
            </TouchableOpacity>
          )}
          {quantity > 0 && (
            <Text style={styles.lineTotal}>{formatCurrency(item.price * quantity)}</Text>
          )}
        </View>
      </View>
    );
  };

  const renderCartModal = () => (
    <Modal
      visible={cartVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setCartVisible(false)}
      statusBarTranslucent={true}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainerWrapper}>
          <View style={styles.cartModal}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Order Summary</Text>
                {selectedStore && (
                  <Text style={styles.cartStoreName}>{selectedStore.name}</Text>
                )}
              </View>
              <TouchableOpacity onPress={() => setCartVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalContentWrapper}>
              <FlatList
                data={cart}
                keyExtractor={(item) => item.product.id}
                showsVerticalScrollIndicator={false}
                style={styles.cartList}
                contentContainerStyle={styles.cartListContent}
                renderItem={({ item }) => (
                  <View style={styles.cartItem}>
                    <Image source={{ uri: item.product.image }} style={styles.cartItemImage} />
                    <View style={styles.cartItemInfo}>
                      <Text style={styles.cartItemName}>{item.product.name}</Text>
                      <Text style={styles.cartItemCode}>{item.product.code}</Text>
                      <Text style={styles.cartItemPrice}>
                        {formatCurrency(item.product.price)} × {item.quantity}
                      </Text>
                    </View>
                    <View style={styles.cartItemRight}>
                      <Text style={styles.cartItemTotal}>
                        {formatCurrency(item.product.price * item.quantity)}
                      </Text>
                      <View style={styles.cartQtyControl}>
                        <TouchableOpacity
                          style={styles.cartQtyBtn}
                          onPress={() => updateCart(item.product, -1)}
                        >
                          <Ionicons name="remove" size={16} color="#666" />
                        </TouchableOpacity>
                        <Text style={styles.cartQtyText}>{item.quantity}</Text>
                        <TouchableOpacity
                          style={styles.cartQtyBtn}
                          onPress={() => updateCart(item.product, 1)}
                        >
                          <Ionicons name="add" size={16} color="#666" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                )}
                ListEmptyComponent={
                  <View style={styles.emptyCart}>
                    <Ionicons name="cart-outline" size={64} color="#ccc" />
                    <Text style={styles.emptyCartText}>Your cart is empty</Text>
                  </View>
                }
              />

              {cart.length > 0 && (
            <View style={[styles.cartFooter, { paddingBottom: insets.bottom + 16 }]}>
              <View style={styles.cartTotalRow}>
                <Text style={styles.cartTotalLabel}>Total Items</Text>
                <Text style={styles.cartTotalValue}>{cartItemsCount}</Text>
              </View>
              <View style={styles.cartTotalRow}>
                <Text style={styles.cartGrandLabel}>Grand Total</Text>
                <Text style={styles.cartGrandValue}>{formatCurrency(cartTotal)}</Text>
              </View>

              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={handleConfirmOrder}
                activeOpacity={0.8}
                disabled={isCheckingLocation}
              >
                <LinearGradient
                  colors={isCheckingLocation ? ['#9e9e9e', '#757575'] : ['#4caf50', '#2e7d32']}
                  style={styles.confirmBtnGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  {isCheckingLocation ? (
                    <>
                      <ActivityIndicator size="small" color="#fff" />
                      <Text style={styles.confirmBtnText}>Verifying Location...</Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={22} color="#fff" />
                      <Text style={styles.confirmBtnText}>Confirm Order</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a73e8" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#1a73e8', '#0d47a1']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>New Order</Text>
        </View>
        {selectedStore && renderStoreSelector()}
      </LinearGradient>

      {/* Product Search & Categories */}
      {selectedStore && (
        <View style={styles.filterSection}>
          <View style={styles.productSearchBox}>
            <Ionicons name="search" size={20} color="#999" />
            <TextInput
              style={styles.productSearchInput}
              placeholder="Search products..."
              placeholderTextColor="#999"
              value={productSearch}
              onChangeText={(text) => setProductSearch(text.trim())}
            />
            {productSearch.length > 0 && (
              <TouchableOpacity onPress={() => setProductSearch('')}>
                <Ionicons name="close-circle" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            horizontal
            data={categories}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesContainer}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.categoryChip,
                  selectedCategory === item && styles.categoryChipActive
                ]}
                onPress={() => setSelectedCategory(item)}
              >
                <Text style={[
                  styles.categoryChipText,
                  selectedCategory === item && styles.categoryChipTextActive
                ]}>
                  {item}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>
      )}

      {/* Products List */}
      {selectedStore ? (
        <FlatList
          data={filteredProducts}
          renderItem={renderProductCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.productsList}
          showsVerticalScrollIndicator={false}
          numColumns={2}
          columnWrapperStyle={styles.productsRow}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="cube-outline" size={64} color="#ccc" />
              <Text style={styles.emptyText}>No products found</Text>
            </View>
          }
        />
      ) : (
        <View style={styles.selectStorePrompt}>
          <View style={styles.selectStoreIcon}>
            <Ionicons name="storefront-outline" size={64} color="#1a73e8" />
          </View>
          <Text style={styles.selectStoreTitle}>Select a Store</Text>
          <Text style={styles.selectStoreSubtitle}>
            Please select a store first to start adding products to your order
          </Text>
          <TouchableOpacity
            style={styles.selectStoreBtn}
            onPress={() => setStoreModalVisible(true)}
          >
            <LinearGradient
              colors={['#1a73e8', '#0d47a1']}
              style={styles.selectStoreBtnGradient}
            >
              <Ionicons name="storefront" size={20} color="#fff" />
              <Text style={styles.selectStoreBtnText}>Select Store</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      {/* Floating Cart Button */}
      {cart.length > 0 && (
        <Animated.View
          style={[
            styles.floatingCart,
            {
              transform: [{
                scale: cartAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.1]
                })
              }]
            }
          ]}
        >
          <TouchableOpacity
            style={styles.floatingCartBtn}
            onPress={() => setCartVisible(true)}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={['#1a73e8', '#0d47a1']}
              style={styles.floatingCartGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.floatingCartLeft}>
                <View style={styles.cartIconBadge}>
                  <Ionicons name="cart" size={22} color="#fff" />
                  <View style={styles.cartBadge}>
                    <Text style={styles.cartBadgeText}>{cartItemsCount}</Text>
                  </View>
                </View>
                <View>
                  <Text style={styles.floatingCartItems}>{cartItemsCount} items</Text>
                  <Text style={styles.floatingCartTotal}>{formatCurrency(cartTotal)}</Text>
                </View>
              </View>
              <View style={styles.floatingCartRight}>
                <Text style={styles.viewCartText}>View Cart</Text>
                <Ionicons name="chevron-forward" size={18} color="#fff" />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      )}

      {renderStoreModal()}
      {renderCartModal()}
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
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingTop: 10,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
    alignSelf: 'center',
    textAlign: 'center',
  },
  storeSelector: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  selectedStoreInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  storeIconBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  selectedStoreText: {
    flex: 1,
  },
  selectedStoreName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  selectedStoreAddress: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  storeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  changeStoreBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearStoreBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ffebee',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderStore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 10,
  },
  placeholderText: {
    fontSize: 15,
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContainerWrapper: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '90%',
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  modalContentWrapper: {
    flex: 1,
    paddingTop: 20,
    paddingHorizontal: 20,
    minHeight: 0,
  },
  storeModal: {
    backgroundColor: '#fff',
    flex: 1,
    paddingTop: 20,
    display: 'flex',
    flexDirection: 'column',
  },
  storeList: {
    flex: 1,
  },
  storeListContent: {
    paddingBottom: 8,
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
    color: '#1a1a2e',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 16,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1a1a2e',
  },
  storeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    backgroundColor: '#f8f9fc',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  storeItemSelected: {
    backgroundColor: '#e3f2fd',
    borderColor: '#1a73e8',
  },
  storeItemIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  storeItemIconSelected: {
    backgroundColor: '#1a73e8',
  },
  storeItemInfo: {
    flex: 1,
  },
  storeItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1a1a2e',
    marginBottom: 4,
  },
  storeItemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  storeItemAddress: {
    fontSize: 12,
    color: '#888',
  },
  storeItemPhone: {
    fontSize: 12,
    color: '#888',
  },
  filterSection: {
    paddingTop: 16,
  },
  productSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginHorizontal: 16,
    marginBottom: 12,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  productSearchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1a1a2e',
  },
  categoriesContainer: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 12,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  categoryChipActive: {
    backgroundColor: '#1a73e8',
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  categoryChipTextActive: {
    color: '#fff',
  },
  productsList: {
    padding: 12,
    paddingBottom: 120,
  },
  productsRow: {
    justifyContent: 'space-between',
  },
  productCard: {
    width: (width - 40) / 2,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  productCardInCart: {
    borderColor: '#1a73e8',
    backgroundColor: '#f8fbff',
  },
  productImage: {
    width: '100%',
    height: 100,
    borderRadius: 12,
    backgroundColor: '#f0f2f5',
    marginBottom: 10,
  },
  inCartBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  productInfo: {
    marginBottom: 10,
  },
  productCategory: {
    fontSize: 10,
    color: '#1a73e8',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  productName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a2e',
    lineHeight: 18,
  },
  productCode: {
    fontSize: 11,
    color: '#999',
    marginTop: 4,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1a73e8',
    marginTop: 6,
  },
  productStock: {
    fontSize: 11,
    color: '#4caf50',
    marginTop: 2,
  },
  quantityControl: {
    alignItems: 'center',
  },
  quantityWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
    borderRadius: 10,
    overflow: 'hidden',
  },
  qtyBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnPlus: {
    backgroundColor: '#1a73e8',
  },
  qtyText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
    paddingHorizontal: 12,
  },
  lineTotal: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4caf50',
    marginTop: 6,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a73e8',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 20,
    gap: 4,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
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
  selectStorePrompt: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  selectStoreIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  selectStoreTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 8,
  },
  selectStoreSubtitle: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  selectStoreBtn: {
    shadowColor: '#1a73e8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  selectStoreBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
    gap: 10,
  },
  selectStoreBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  floatingCart: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
  },
  floatingCartBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#1a73e8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
  },
  floatingCartGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  floatingCartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cartIconBadge: {
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: -6,
    right: -8,
    backgroundColor: '#ff5252',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  floatingCartItems: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
  },
  floatingCartTotal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fff',
  },
  floatingCartRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewCartText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  cartModal: {
    backgroundColor: '#fff',
    flex: 1,
    paddingTop: 20,
    display: 'flex',
    flexDirection: 'column',
  },
  cartStoreName: {
    fontSize: 13,
    color: '#1a73e8',
    marginTop: 2,
  },
  cartList: {
    flex: 1,
  },
  cartListContent: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8f9fc',
    borderRadius: 14,
    marginBottom: 10,
  },
  cartItemImage: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: '#e0e0e0',
    marginRight: 12,
  },
  cartItemInfo: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a2e',
  },
  cartItemCode: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },
  cartItemPrice: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  cartItemRight: {
    alignItems: 'flex-end',
  },
  cartItemTotal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a73e8',
    marginBottom: 8,
  },
  cartQtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  cartQtyBtn: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartQtyText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a2e',
    paddingHorizontal: 8,
  },
  emptyCart: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyCartText: {
    fontSize: 16,
    color: '#999',
    marginTop: 12,
  },
  cartFooter: {
    borderTopWidth: 2,
    borderTopColor: '#e8ecf4',
    paddingTop: 16,
    paddingHorizontal: 20,
    marginTop: 8,
    flexShrink: 0,
    backgroundColor: '#fff',
  },
  cartTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cartTotalLabel: {
    fontSize: 14,
    color: '#666',
  },
  cartTotalValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a2e',
  },
  cartGrandLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a2e',
  },
  cartGrandValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1a73e8',
  },
  confirmBtn: {
    marginTop: 16,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#4caf50',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  confirmBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 10,
  },
  confirmBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
  },
});

export default ProductSelectionScreen;