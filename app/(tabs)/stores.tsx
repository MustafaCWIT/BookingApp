import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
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
  ScrollView,
  Linking,
  Platform,
  Dimensions,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStores, Store } from '../../contexts/StoresContext';
import { useDistributions } from '../../contexts/DistributionsContext';
import { StoreImage } from '../../components/StoreImage';
import { DistributionSelector, DistributionBadge } from '../../components/DistributionSelector';
import { MapComponent, MapMarker } from '../../components/MapComponent';
import MapView, { Polyline, Marker } from 'react-native-maps';
import * as Location from 'expo-location';

const { width, height } = Dimensions.get('window');

interface RouteCoordinate {
  latitude: number;
  longitude: number;
}

export default function StoresScreen() {
  const insets = useSafeAreaInsets();
  const { stores, loading, refreshStores } = useStores();
  const { selectedDistribution } = useDistributions();
  const [searchQuery, setSearchQuery] = useState('');
  const [distributionModalVisible, setDistributionModalVisible] = useState(false);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Directions state
  const [directionsModalVisible, setDirectionsModalVisible] = useState(false);
  const [userLocation, setUserLocation] = useState<RouteCoordinate | null>(null);
  const [routeCoordinates, setRouteCoordinates] = useState<RouteCoordinate[]>([]);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [distance, setDistance] = useState<string>('');
  const [duration, setDuration] = useState<string>('');
  const mapRef = useRef<MapView>(null);

  // Filter stores by search query
  const filteredStores = useMemo(() => {
    if (!searchQuery.trim()) return stores;

    const query = searchQuery.trim().toLowerCase();
    return stores.filter(store =>
      store.name.toLowerCase().includes(query) ||
      store.address.toLowerCase().includes(query) ||
      (store.customerName && store.customerName.toLowerCase().includes(query)) ||
      (store.phone && store.phone.includes(query))
    );
  }, [stores, searchQuery]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshStores();
    } finally {
      setRefreshing(false);
    }
  };

  const handleStorePress = (store: Store) => {
    setSelectedStore(store);
    setDetailsModalVisible(true);
  };

  const getUserLocation = async (): Promise<RouteCoordinate | null> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Please enable location access to get directions.');
        return null;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };
    } catch (error) {
      Alert.alert('Error', 'Failed to get your current location.');
      return null;
    }
  };

  // Decode polyline from Google Directions API
  const decodePolyline = (encoded: string): RouteCoordinate[] => {
    const poly: RouteCoordinate[] = [];
    let index = 0;
    const len = encoded.length;
    let lat = 0;
    let lng = 0;

    while (index < len) {
      let b;
      let shift = 0;
      let result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lat += dlat;

      shift = 0;
      result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lng += dlng;

      poly.push({
        latitude: lat / 1e5,
        longitude: lng / 1e5,
      });
    }
    return poly;
  };

  // Calculate straight line distance (Haversine formula)
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // Generate intermediate points for a straight line route
  const generateStraightRoute = (start: RouteCoordinate, end: RouteCoordinate): RouteCoordinate[] => {
    const points: RouteCoordinate[] = [];
    const numPoints = 50;

    for (let i = 0; i <= numPoints; i++) {
      const t = i / numPoints;
      points.push({
        latitude: start.latitude + (end.latitude - start.latitude) * t,
        longitude: start.longitude + (end.longitude - start.longitude) * t,
      });
    }

    return points;
  };

  const openDirections = async (store: Store) => {
    setLoadingRoute(true);
    setDirectionsModalVisible(true);
    setRouteCoordinates([]);
    setDistance('');
    setDuration('');

    try {
      const location = await getUserLocation();
      if (!location) {
        setDirectionsModalVisible(false);
        setLoadingRoute(false);
        return;
      }

      setUserLocation(location);

      const destination = {
        latitude: store.latitude,
        longitude: store.longitude,
      };

      // Calculate straight-line distance
      const dist = calculateDistance(
        location.latitude,
        location.longitude,
        destination.latitude,
        destination.longitude
      );

      // Estimate duration (assuming average speed of 40 km/h for driving)
      const estimatedMinutes = Math.round((dist / 40) * 60);

      // Format distance
      if (dist < 1) {
        setDistance(`${Math.round(dist * 1000)} m`);
      } else {
        setDistance(`${dist.toFixed(1)} km`);
      }

      // Format duration
      if (estimatedMinutes < 60) {
        setDuration(`~${estimatedMinutes} min`);
      } else {
        const hours = Math.floor(estimatedMinutes / 60);
        const mins = estimatedMinutes % 60;
        setDuration(`~${hours}h ${mins}m`);
      }

      // Generate route points
      const route = generateStraightRoute(location, destination);
      setRouteCoordinates(route);

      // Fit map to show both points
      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.fitToCoordinates(
            [location, destination],
            {
              edgePadding: { top: 100, right: 50, bottom: 200, left: 50 },
              animated: true,
            }
          );
        }
      }, 500);

    } catch (error) {
      Alert.alert('Error', 'Failed to calculate route.');
    } finally {
      setLoadingRoute(false);
    }
  };

  const openExternalMaps = (latitude: number, longitude: number, storeName: string) => {
    const scheme = Platform.select({
      ios: 'maps:0,0?q=',
      android: 'geo:0,0?q=',
    });
    const latLng = `${latitude},${longitude}`;
    const label = encodeURIComponent(storeName);
    const url = Platform.select({
      ios: `${scheme}${label}@${latLng}`,
      android: `${scheme}${latLng}(${label})`,
    });

    if (url) {
      Linking.openURL(url);
    }
  };

  const callStore = (phone: string) => {
    if (phone) {
      Linking.openURL(`tel:${phone}`);
    }
  };

  const renderStoreCard = useCallback(({ item }: { item: Store }) => (
    <TouchableOpacity
      style={styles.storeCard}
      activeOpacity={0.7}
      onPress={() => handleStorePress(item)}
    >
      <View style={styles.cardContent}>
        <View style={styles.storeIconContainer}>
          {item.imageUrl ? (
            <StoreImage uri={item.imageUrl} style={styles.storeIconImage} />
          ) : (
            <Ionicons name="storefront" size={24} color="#1a73e8" />
          )}
        </View>
        <View style={styles.storeInfo}>
          <Text style={styles.storeName} numberOfLines={1}>{item.name}</Text>
          {item.customerName && (
            <View style={styles.customerRow}>
              <Ionicons name="person-outline" size={12} color="#666" />
              <Text style={styles.customerName} numberOfLines={1}>{item.customerName}</Text>
            </View>
          )}
          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={12} color="#888" />
            <Text style={styles.storeAddress} numberOfLines={2}>{item.address}</Text>
          </View>
          {item.phone && (
            <View style={styles.phoneRow}>
              <Ionicons name="call-outline" size={12} color="#888" />
              <Text style={styles.storePhone}>{item.phone}</Text>
            </View>
          )}
        </View>
        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleStorePress(item)}
          >
            <Ionicons name="chevron-forward" size={20} color="#999" />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  ), []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a73e8" translucent={false} />

      {/* Header */}
      <LinearGradient colors={['#1a73e8', '#0d47a1']} style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerTop}>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Stores</Text>
            <Text style={styles.headerSubtitle}>
              {filteredStores.length} {filteredStores.length === 1 ? 'store' : 'stores'} available
            </Text>
          </View>
        </View>

        {/* Distribution Badge */}
        <DistributionBadge onPress={() => setDistributionModalVisible(true)} />
      </LinearGradient>

      {/* Search Bar */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search stores by name, address, or phone..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.trim().length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={styles.searchClearBtn}
            >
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
          <RefreshControl
            refreshing={refreshing || loading}
            onRefresh={onRefresh}
            colors={['#1a73e8']}
            tintColor="#1a73e8"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="storefront-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>
              {searchQuery.trim() ? 'No stores found' : 'No stores available'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery.trim()
                ? 'Try a different search term'
                : selectedDistribution
                  ? 'No stores in this distribution'
                  : 'Please select a distribution first'}
            </Text>
          </View>
        }
      />

      {/* Store Details Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={detailsModalVisible}
        onRequestClose={() => setDetailsModalVisible(false)}
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainerWrapper}>
            <View style={styles.modalContainer}>
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Store Details</Text>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setDetailsModalVisible(false)}
                >
                  <Ionicons name="close" size={28} color="#fff" />
                </TouchableOpacity>
              </View>

              {selectedStore && (
                <ScrollView
                  style={styles.modalScrollView}
                  contentContainerStyle={styles.modalScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  {/* Map Section at Top */}
                  <View style={styles.mapSectionTop}>
                    <View style={styles.mapContainerTop}>
                      <MapComponent
                        style={styles.map}
                        initialRegion={{
                          latitude: selectedStore.latitude || 0,
                          longitude: selectedStore.longitude || 0,
                          latitudeDelta: 0.01,
                          longitudeDelta: 0.01,
                        }}
                        scrollEnabled={false}
                        zoomEnabled={false}
                        pitchEnabled={false}
                        rotateEnabled={false}
                      >
                        <MapMarker
                          coordinate={{
                            latitude: selectedStore.latitude || 0,
                            longitude: selectedStore.longitude || 0,
                          }}
                          title={selectedStore.name}
                          description={selectedStore.address}
                        />
                      </MapComponent>
                    </View>

                    {/* Map Actions Overlay */}
                    <View style={styles.mapActionsOverlay}>
                      <TouchableOpacity
                        style={styles.mapActionBtnOverlay}
                        onPress={() => {
                          setDetailsModalVisible(false);
                          setTimeout(() => openDirections(selectedStore), 300);
                        }}
                      >
                        <Ionicons name="navigate" size={18} color="#fff" />
                        <Text style={styles.mapActionTextOverlay}>Directions</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.mapActionBtnOverlay, styles.mapActionBtnSecondary]}
                        onPress={() => openExternalMaps(selectedStore.latitude, selectedStore.longitude, selectedStore.name)}
                      >
                        <Ionicons name="open-outline" size={18} color="#1a73e8" />
                        <Text style={[styles.mapActionTextOverlay, styles.mapActionTextSecondary]}>Open in Maps</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Store Name & Customer */}
                  <View style={styles.detailsNameSection}>
                    <Text style={styles.detailsStoreName}>{selectedStore.name}</Text>
                    {selectedStore.customerName && (
                      <View style={styles.detailsCustomerBadge}>
                        <Ionicons name="person" size={14} color="#2e7d32" />
                        <Text style={styles.detailsCustomerName}>{selectedStore.customerName}</Text>
                      </View>
                    )}
                  </View>

                  {/* Address Section */}
                  <View style={styles.addressSection}>
                    <View style={styles.addressHeader}>
                      <Ionicons name="location" size={20} color="#1a73e8" />
                      <Text style={styles.addressTitle}>Address</Text>
                    </View>
                    <Text style={styles.addressText}>{selectedStore.address}</Text>
                  </View>

                  {/* Store Image Section */}
                  {selectedStore.imageUrl && (
                    <View style={styles.storeImageSection}>
                      <View style={styles.storeImageHeader}>
                        <Ionicons name="image" size={20} color="#1a73e8" />
                        <Text style={styles.storeImageTitle}>Store Photo</Text>
                      </View>
                      <View style={styles.storeImageContainer}>
                        <StoreImage uri={selectedStore.imageUrl} style={styles.detailsImage} />
                      </View>
                    </View>
                  )}

                  {/* Contact Section */}
                  {selectedStore.phone && (
                    <View style={styles.contactSection}>
                      <View style={styles.contactHeader}>
                        <Ionicons name="call" size={20} color="#1a73e8" />
                        <Text style={styles.contactTitle}>Contact</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.phoneButton}
                        onPress={() => callStore(selectedStore.phone)}
                      >
                        <Text style={styles.phoneText}>{selectedStore.phone}</Text>
                        <View style={styles.callBadge}>
                          <Ionicons name="call" size={16} color="#fff" />
                          <Text style={styles.callBadgeText}>Call</Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Coordinates Section */}
                  <View style={styles.coordsSection}>
                    <View style={styles.coordsHeader}>
                      <Ionicons name="compass" size={20} color="#1a73e8" />
                      <Text style={styles.coordsTitle}>Coordinates</Text>
                    </View>
                    <View style={styles.coordsGrid}>
                      <View style={styles.coordItem}>
                        <Text style={styles.coordLabel}>Latitude</Text>
                        <Text style={styles.coordValue}>{selectedStore.latitude?.toFixed(6) || 'N/A'}</Text>
                      </View>
                      <View style={styles.coordDivider} />
                      <View style={styles.coordItem}>
                        <Text style={styles.coordLabel}>Longitude</Text>
                        <Text style={styles.coordValue}>{selectedStore.longitude?.toFixed(6) || 'N/A'}</Text>
                      </View>
                    </View>
                  </View>
                </ScrollView>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Directions Modal - Full Screen Map */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={directionsModalVisible}
        onRequestClose={() => setDirectionsModalVisible(false)}
        statusBarTranslucent={true}
      >
        <View style={styles.directionsContainer}>
          {/* Full Screen Map */}
          <MapView
            ref={mapRef}
            style={styles.fullScreenMap}
            initialRegion={{
              latitude: selectedStore?.latitude || 0,
              longitude: selectedStore?.longitude || 0,
              latitudeDelta: 0.1,
              longitudeDelta: 0.1,
            }}
            showsUserLocation={true}
            showsMyLocationButton={false}
            showsCompass={false}
          >
            {/* User Location Marker */}
            {userLocation && (
              <Marker
                coordinate={userLocation}
                title="Your Location"
                pinColor="#4caf50"
              >
                <View style={styles.userMarker}>
                  <Ionicons name="person" size={16} color="#fff" />
                </View>
              </Marker>
            )}

            {/* Store Destination Marker */}
            {selectedStore && (
              <Marker
                coordinate={{
                  latitude: selectedStore.latitude,
                  longitude: selectedStore.longitude,
                }}
                title={selectedStore.name}
                description={selectedStore.address}
              >
                <View style={styles.storeMarker}>
                  <Ionicons name="storefront" size={18} color="#fff" />
                </View>
              </Marker>
            )}

            {/* Route Polyline */}
            {routeCoordinates.length > 0 && (
              <Polyline
                coordinates={routeCoordinates}
                strokeColor="#1a73e8"
                strokeWidth={4}
                lineDashPattern={[1]}
              />
            )}
          </MapView>

          {/* Header Overlay */}
          <View style={[styles.directionsHeader, { paddingTop: insets.top + 10 }]}>
            <TouchableOpacity
              style={styles.directionsBackBtn}
              onPress={() => setDirectionsModalVisible(false)}
            >
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.directionsHeaderText}>
              <Text style={styles.directionsTitle}>Directions</Text>
              <Text style={styles.directionsSubtitle} numberOfLines={1}>
                {selectedStore?.name}
              </Text>
            </View>
          </View>

          {/* Bottom Info Card */}
          <View style={[styles.directionsInfoCard, { paddingBottom: insets.bottom + 20 }]}>
            {loadingRoute ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#1a73e8" />
                <Text style={styles.loadingText}>Calculating route...</Text>
              </View>
            ) : (
              <>
                {/* Route Info */}
                <View style={styles.routeInfoRow}>
                  <View style={styles.routeInfoItem}>
                    <Ionicons name="navigate-circle" size={28} color="#1a73e8" />
                    <Text style={styles.routeInfoValue}>{distance || '--'}</Text>
                    <Text style={styles.routeInfoLabel}>Distance</Text>
                  </View>
                  <View style={styles.routeInfoDivider} />
                  <View style={styles.routeInfoItem}>
                    <Ionicons name="time" size={28} color="#1a73e8" />
                    <Text style={styles.routeInfoValue}>{duration || '--'}</Text>
                    <Text style={styles.routeInfoLabel}>Est. Time</Text>
                  </View>
                </View>

                {/* Destination Info */}
                <View style={styles.destinationInfo}>
                  <Ionicons name="location" size={20} color="#e53935" />
                  <Text style={styles.destinationText} numberOfLines={2}>
                    {selectedStore?.address}
                  </Text>
                </View>

                {/* Action Buttons */}
                <View style={styles.directionsActions}>
                  <TouchableOpacity
                    style={styles.startNavigationBtn}
                    onPress={() => {
                      if (selectedStore) {
                        openExternalMaps(selectedStore.latitude, selectedStore.longitude, selectedStore.name);
                      }
                    }}
                  >
                    <Ionicons name="navigate" size={20} color="#fff" />
                    <Text style={styles.startNavigationText}>Start Navigation</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Distribution Selector Modal */}
      <DistributionSelector
        visible={distributionModalVisible}
        onClose={() => setDistributionModalVisible(false)}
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
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingTop: 10,
  },
  headerTop: {
    marginTop: 10,
    marginBottom: 16,
  },
  headerContent: {
    alignItems: 'flex-start',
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
  storeCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f2f5',
  },
  cardContent: {
    flexDirection: 'row',
    padding: 14,
    alignItems: 'center',
  },
  storeIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    overflow: 'hidden',
  },
  storeIconImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  storeInfo: {
    flex: 1,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 4,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  customerName: {
    fontSize: 13,
    color: '#666',
    flex: 1,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginBottom: 4,
  },
  storeAddress: {
    fontSize: 12,
    color: '#888',
    flex: 1,
    lineHeight: 16,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  storePhone: {
    fontSize: 12,
    color: '#1a73e8',
    fontWeight: '500',
  },
  cardActions: {
    paddingLeft: 8,
  },
  actionButton: {
    padding: 8,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainerWrapper: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: height * 0.75,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 0,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#1a73e8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  modalScrollView: {
    flex: 1,
  },
  modalScrollContent: {
    paddingBottom: 20,
    flexGrow: 1,
  },
  // Map Section at Top
  mapSectionTop: {
    width: '100%',
    height: 240,
    position: 'relative',
    backgroundColor: '#e3f2fd',
  },
  mapContainerTop: {
    width: '100%',
    height: '100%',
  },
  mapActionsOverlay: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    gap: 12,
  },
  mapActionBtnOverlay: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a73e8',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  mapActionBtnSecondary: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#1a73e8',
  },
  mapActionTextOverlay: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  mapActionTextSecondary: {
    color: '#1a73e8',
  },
  // Details Name Section
  detailsNameSection: {
    padding: 20,
    paddingBottom: 16,
    backgroundColor: '#fff',
  },
  detailsStoreName: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1a1a2e',
    marginBottom: 10,
    letterSpacing: -0.5,
  },
  detailsCustomerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 24,
    alignSelf: 'flex-start',
    gap: 8,
  },
  detailsCustomerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2e7d32',
  },
  // Address Section
  addressSection: {
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 16,
  },
  addressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  addressTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  addressText: {
    fontSize: 14,
    color: '#555',
    lineHeight: 22,
  },
  // Store Image Section
  storeImageSection: {
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 16,
  },
  storeImageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  storeImageTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  storeImageContainer: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  detailsImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  // Contact Section
  contactSection: {
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 16,
  },
  contactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  contactTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  phoneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8ecf4',
  },
  phoneText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  callBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4caf50',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 24,
    gap: 6,
    shadowColor: '#4caf50',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  callBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },
  // Coordinates Section
  coordsSection: {
    marginHorizontal: 20,
    marginBottom: 0,
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 16,
  },
  coordsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  coordsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  coordsGrid: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e8ecf4',
  },
  coordItem: {
    flex: 1,
    alignItems: 'center',
  },
  coordDivider: {
    width: 1,
    backgroundColor: '#e8ecf4',
    marginHorizontal: 16,
  },
  coordLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#888',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  coordValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a73e8',
  },
  // Directions Modal Styles
  directionsContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  fullScreenMap: {
    ...StyleSheet.absoluteFillObject,
  },
  directionsHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: 'rgba(26, 115, 232, 0.95)',
  },
  directionsBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  directionsHeaderText: {
    flex: 1,
    marginLeft: 12,
  },
  directionsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  directionsSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  directionsInfoCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  routeInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  routeInfoItem: {
    flex: 1,
    alignItems: 'center',
  },
  routeInfoValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1a1a2e',
    marginTop: 8,
  },
  routeInfoLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
    textTransform: 'uppercase',
  },
  routeInfoDivider: {
    width: 1,
    height: 60,
    backgroundColor: '#e8ecf4',
    marginHorizontal: 20,
  },
  destinationInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    gap: 10,
  },
  destinationText: {
    flex: 1,
    fontSize: 14,
    color: '#555',
    lineHeight: 20,
  },
  directionsActions: {
    gap: 12,
  },
  startNavigationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a73e8',
    paddingVertical: 16,
    borderRadius: 14,
    gap: 10,
    shadowColor: '#1a73e8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  startNavigationText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  userMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4caf50',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  storeMarker: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e53935',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
});
