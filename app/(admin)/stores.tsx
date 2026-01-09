import React, { useState, useEffect } from 'react';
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
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Animated,
  Image,
  Keyboard,
  Modal,
  Linking,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import Papa from 'papaparse';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../lib/supabase';
import { LinearGradient } from 'expo-linear-gradient';
import { MapComponent, MapMarker } from '../../components/MapComponent';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useAdmin, AdminStore } from '../../contexts/AdminContext';
import { StoreImage } from '../../components/StoreImage';
import { LoadingOverlay } from '../../components/LoadingOverlay';

export default function StoresScreen() {
  const insets = useSafeAreaInsets();
  const { stores, distributions, loading, loadingStores, refreshData, deleteStores, addStore, stats } = useAdmin();
  const [selectedDistributionId, setSelectedDistributionId] = useState('');
  const [distModalVisible, setDistModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'default' | 'registered'>('all');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedStores, setSelectedStores] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  // Add Store Form state
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [capturedAddress, setCapturedAddress] = useState<string>('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [storeNameError, setStoreNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [storeImage, setStoreImage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const successAnimation = new Animated.Value(0);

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

  const handleImportCSV = async () => {
    console.log('--- Store CSV Import Started ---');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/comma-separated-values', 'text/csv'],
      });

      console.log('Picker result:', JSON.stringify(result));

      if (result.canceled) {
        console.log('Import canceled by user');
        return;
      }

      setIsImporting(true);
      const fileUri = result.assets[0].uri;
      console.log('File URI:', fileUri);

      let csvString = '';
      if (Platform.OS === 'web' && (result.assets[0] as any).file) {
        console.log('Web environment detected');
        csvString = await (result.assets[0] as any).file.text();
      } else {
        console.log('Native environment detected');
        csvString = await FileSystem.readAsStringAsync(fileUri);
      }

      console.log('CSV String length:', csvString.length);
      console.log('CSV Preview (first 100 chars):', csvString.substring(0, 100));

      Papa.parse(csvString, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          console.log('PapaParse complete. Row count:', results.data.length);
          const rawData = results.data as any[];

          if (rawData.length === 0) {
            console.warn('CSV file is empty or has no data rows');
            Alert.alert('Error', 'CSV file is empty');
            setIsImporting(false);
            return;
          }

          // 1. Fetch current distributions for mapping numeric dist_id to UUID
          console.log('Fetching distribution mapping table from Supabase...');
          const { data: distributionsMap, error: distMapError } = await supabase
            .from('distributions')
            .select('id, dist_id');

          if (distMapError) {
            console.error('Error fetching distributions mapping:', distMapError);
            Alert.alert('Import Error', 'Could not fetch distribution mapping. Please try again.');
            setIsImporting(false);
            return;
          }

          console.log(`Fetched ${distributionsMap?.length || 0} distribution mappings`);

          // Create a lookup object: { numeric_dist_id: uuid_id }
          const distLookup: Record<number, string> = {};
          distributionsMap?.forEach((d: any) => {
            if (d.dist_id !== null) distLookup[d.dist_id] = d.id;
          });
          console.log('Distribution Lookup Map:', JSON.stringify(distLookup));

          // 2. Map CSV headers and find distribution IDs
          console.log('Mapping CSV data to Store objects...');
          const storesToInsert = rawData.map((row, index) => {
            const numericDistId = (row.dist_id || row.Dist_ID) ? Number(row.dist_id || row.Dist_ID) : null;

            // Resolve the UUID distribution_id
            let uuidLink = (numericDistId !== null && distLookup[numericDistId])
              ? distLookup[numericDistId]
              : null;

            // Fallback to name/code lookup if numeric ID lookup fails
            if (!uuidLink) {
              const distCode = (row.distribution_code || row['Dist Code'] || row.distribution || row.Distribution || '').toString().trim();
              const distribution = distributions.find(d =>
                d.code.toLowerCase() === distCode.toLowerCase() ||
                d.name.toLowerCase() === distCode.toLowerCase() ||
                d.id === row.distribution_id
              );
              uuidLink = distribution?.id || (typeof row.distribution_id === 'string' ? row.distribution_id : null);
            }

            if (!uuidLink) {
              console.warn(`Row ${index + 1}: Could not resolve distribution for dist_id: ${numericDistId} or code: ${row.distribution_code}`);
            }

            return {
              name: row.name || row.Name || row['Store Name'],
              address: row.address || row.Address || row['Store Address'] || 'Imported Store',
              phone: row.phone || row.Phone || row.Contact || null,
              latitude: parseFloat(row.latitude || row.Lat || row.Latitude || '0'),
              longitude: parseFloat(row.longitude || row.Lon || row.Long || row.Longitude || '0'),
              distribution_id: uuidLink,
              is_default: true,
              customer_name: row.customer_name || row['Customer Name'] || null,
              customer_type_id: row.customer_type_id ? Number(row.customer_type_id) : null,
              area_name: row.area_name || row['Area Name'] || null,
              pop_type: row.pop_type || row['Pop Type'] || null,
              order_booker_name: row.order_booker_name || row['Order Booker Name'] || null,
              ob_id: row.ob_id ? Number(row.ob_id) : null,
              Selesmen_Name: row.Selesmen_Name || row.salesman_name || row['Salesman Name'] || null,
              sm_id: row.sm_id ? Number(row.sm_id) : null,
              Week_day_Name: row.Week_day_Name || row['Week Day Name'] || null,
              ob_sheet_seq_no: row.ob_sheet_seq_no ? Number(row.ob_sheet_seq_no) : null,
              GST_Status: row.GST_Status || row['GST Status'] || null,
              dist_id: numericDistId
            };
          }).filter(s => s.name && s.distribution_id);

          console.log(`Prepared ${storesToInsert.length} stores for insertion`);
          if (storesToInsert.length > 0) {
            console.log('Sample Store data (row 1):', JSON.stringify(storesToInsert[0]));
          }

          if (storesToInsert.length === 0) {
            console.error('No valid stores found after processing CSV. Missing name or distribution_id mapping.');
            Alert.alert('Error', 'No valid stores found. Ensure distributions exist and headers match (e.g., name, address, latitude, longitude, dist_id).');
            setIsImporting(false);
            return;
          }

          console.log('Inserting stores into Supabase...');
          const { error } = await supabase
            .from('stores')
            .insert(storesToInsert);

          if (error) {
            console.error('Supabase Insert Error:', error);
            Alert.alert('Import Failed', error.message);
          } else {
            console.log('Import successful! Refreshing UI...');
            Alert.alert('Success', `Imported ${storesToInsert.length} stores successfully!`);
            refreshData();
          }
          setIsImporting(false);
          console.log('--- Store Import Process Finished ---');
        },
        error: (parseError: any) => {
          console.error('PapaParse Parse Error:', parseError);
          Alert.alert('Error', 'Failed to parse CSV: ' + parseError.message);
          setIsImporting(false);
        }
      });
    } catch (error: any) {
      console.error('Unexpected error in handleImportCSV:', error);
      Alert.alert('Error', 'An unexpected error occurred during import');
      setIsImporting(false);
    }
  };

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
        aspect: [4, 3],
        quality: 0.5,
      });

      if (!result.canceled) {
        setStoreImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const uploadImage = async (uri: string) => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();

      const fileExt = uri.split('.').pop() || 'jpg';
      const fileName = `store_${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `stores/${fileName}`;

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
    }
  };

  // Location handling
  useEffect(() => {
    if (showRegisterForm) {
      requestLocationAndCapture();
    }
  }, [showRegisterForm]);

  const requestLocationAndCapture = async () => {
    setIsLoadingLocation(true);
    setLocationError('');

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationError('Location permission denied');
        Alert.alert(
          'Location Permission Required',
          'Please enable location access to register a store with accurate location. You can continue without it but map features may be limited.',
          [
            {
              text: 'Cancel',
              style: 'cancel',
              onPress: () => setShowRegisterForm(false)
            },
            {
              text: 'Continue Anyway',
              onPress: () => {
                setLocationError('');
                setIsLoadingLocation(false);
                setLatitude(0.0);
                setLongitude(0.0);
                if (!capturedAddress) setCapturedAddress('Location not captured');
              }
            },
            { text: 'Retry', onPress: requestLocationAndCapture },
          ]
        );
        setIsLoadingLocation(false);
        return;
      }

      const isLocationEnabled = await Location.hasServicesEnabledAsync();
      if (!isLocationEnabled) {
        setLocationError('Location services disabled');
        Alert.alert(
          'Location Services Disabled',
          'Please enable location services for accurate store location. You can continue without it.',
          [
            {
              text: 'Cancel',
              style: 'cancel',
              onPress: () => setShowRegisterForm(false)
            },
            {
              text: 'Continue Anyway',
              onPress: () => {
                setLocationError('');
                setIsLoadingLocation(false);
                setLatitude(0.0);
                setLongitude(0.0);
                if (!capturedAddress) setCapturedAddress('Location not captured');
              }
            },
            { text: 'Settings', onPress: () => Platform.OS === 'ios' ? Linking.openURL('app-settings:') : Linking.openSettings() }
          ]
        );
        setIsLoadingLocation(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLatitude(location.coords.latitude);
      setLongitude(location.coords.longitude);
      setLocationError('');

      await updateAddressFromCoords(location.coords.latitude, location.coords.longitude);
    } catch (error) {
      setLocationError('Failed to get location');
      Alert.alert(
        'Location Error',
        'Unable to get your location. You can try again or continue without accurate location.',
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => setShowRegisterForm(false)
          },
          {
            text: 'Continue Anyway',
            onPress: () => {
              setLocationError('');
              setIsLoadingLocation(false);
              setLatitude(0.0);
              setLongitude(0.0);
              if (!capturedAddress) setCapturedAddress('Location not captured');
            }
          },
          { text: 'Retry', onPress: requestLocationAndCapture },
        ]
      );
    } finally {
      setIsLoadingLocation(false);
    }
  };

  const updateAddressFromCoords = async (lat: number, lon: number) => {
    try {
      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude: lat,
        longitude: lon,
      });

      if (reverseGeocode.length > 0) {
        const address = reverseGeocode[0];
        const addressParts = [
          address.name,
          address.street,
          address.district,
          address.city,
          address.region
        ].filter(part => part && part !== null);

        const formattedAddress = addressParts.join(', ');
        setCapturedAddress(formattedAddress || 'Address not found');
      } else {
        setCapturedAddress('Address not found');
      }
    } catch (geoError) {

      setCapturedAddress('Address fetch failed');
    }
  };

  const updateCoordsFromAddress = async (address: string) => {
    if (!address.trim()) return;

    try {
      const geocodedLocation = await Location.geocodeAsync(address);
      if (geocodedLocation.length > 0) {
        const { latitude: newLat, longitude: newLon } = geocodedLocation[0];
        setLatitude(newLat);
        setLongitude(newLon);
      }
    } catch (error) {

    }
  };

  const handleMarkerDragEnd = (e: any) => {
    const { latitude: newLat, longitude: newLon } = e.nativeEvent.coordinate;
    setLatitude(newLat);
    setLongitude(newLon);
    updateAddressFromCoords(newLat, newLon);
  };

  const resetForm = () => {
    setStoreName('');
    setStorePhone('');
    setCapturedAddress('');
    setLatitude(null);
    setLongitude(null);
    setSelectedDistributionId('');
    setStoreNameError('');
    setPhoneError('');
    setStoreImage(null);
    setLocationError('');
  };

  const validateForm = () => {
    let isValid = true;

    if (!storeName.trim()) {
      setStoreNameError('Store name is required');
      isValid = false;
    } else {
      setStoreNameError('');
    }

    if (storePhone.trim()) {
      const pakPhoneRegex = /^((\+92)|(92)|0)?3\d{9}$/;
      if (!pakPhoneRegex.test(storePhone.replace(/\s/g, ''))) {
        setPhoneError('Invalid Phone Number. Use 03xx-xxxxxxx');
        isValid = false;
      } else {
        setPhoneError('');
      }
    } else {
      setPhoneError('');
    }

    if (!selectedDistributionId) {
      Alert.alert('Distribution Required', 'Please select a distribution for this store.');
      isValid = false;
    }

    if (latitude === null || longitude === null) {
      Alert.alert('Location Required', 'Please wait for location to be captured or retry.');
      isValid = false;
    }

    return isValid;
  };

  const handleSubmit = async () => {
    Keyboard.dismiss();
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      let imageUrl = null;
      if (storeImage) {
        setIsUploading(true);
        try {
          imageUrl = await uploadImage(storeImage);
        } catch (err) {
          Alert.alert('Upload Failed', 'Failed to upload store image. Proceeding without image.');
        } finally {
          setIsUploading(false);
        }
      }

      await addStore({
        name: storeName.trim(),
        address: capturedAddress || 'Admin Added Store',
        phone: storePhone.trim() || undefined,
        latitude: latitude!,
        longitude: longitude!,
        imageUrl: imageUrl || undefined,
        distributionId: selectedDistributionId,
      });

      // Show success animation
      Animated.sequence([
        Animated.timing(successAnimation, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(successAnimation, {
          toValue: 0,
          duration: 300,
          delay: 1000,
          useNativeDriver: true,
        }),
      ]).start();

      Alert.alert(
        'Success!',
        `Store "${storeName.trim()}" has been added successfully!`,
        [
          {
            text: 'OK',
            onPress: () => {
              resetForm();
              setShowRegisterForm(false);
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to add store. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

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
            {item.popType && (
              <View style={[styles.typeBadge, { backgroundColor: '#f3e5f5', marginLeft: 6 }]}>
                <Text style={[styles.typeText, { color: '#7b1fa2' }]}>
                  {item.popType}
                </Text>
              </View>
            )}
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

  // Render Add Store Form (full page like salesman register)
  if (showRegisterForm) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

        {/* Header */}
        <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => { setShowRegisterForm(false); resetForm(); }} style={styles.headerActionBtn}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={[styles.headerContentList, { marginLeft: 12 }]}>
              <Text style={styles.headerTitle}>Add New Store</Text>
              <Text style={styles.headerSubtitle}>Enter store details below</Text>
            </View>
          </View>
        </LinearGradient>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoid}
        >

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Location Status Card */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Ionicons name="location-sharp" size={24} color="#d32f2f" />
                <Text style={styles.cardTitle}>Location Status</Text>
              </View>

              {isLoadingLocation ? (
                <View style={styles.locationLoading}>
                  <ActivityIndicator size="large" color="#d32f2f" />
                  <Text style={styles.locationLoadingText}>Capturing your location...</Text>
                </View>
              ) : locationError ? (
                <View style={styles.locationError}>
                  <Ionicons name="alert-circle" size={48} color="#ff5252" />
                  <Text style={styles.locationErrorText}>{locationError}</Text>
                  <TouchableOpacity style={styles.retryBtn} onPress={requestLocationAndCapture}>
                    <Ionicons name="refresh" size={18} color="#d32f2f" />
                    <Text style={styles.retryBtnText}>Retry</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.locationSuccess}>
                  <View style={styles.mapVisualContainer}>
                    {/* Map View */}
                    <View style={styles.mapContainer}>
                      <MapComponent
                        style={styles.map}
                        initialRegion={{
                          latitude: latitude || 0,
                          longitude: longitude || 0,
                          latitudeDelta: 0.005,
                          longitudeDelta: 0.005,
                        }}
                        region={{
                          latitude: latitude || 0,
                          longitude: longitude || 0,
                          latitudeDelta: 0.005,
                          longitudeDelta: 0.005,
                        }}
                        scrollEnabled={false}
                        zoomEnabled={false}
                        pitchEnabled={false}
                        rotateEnabled={false}
                      >
                        <MapMarker
                          key={`${latitude}-${longitude}-${storeName}`}
                          coordinate={{
                            latitude: latitude || 0,
                            longitude: longitude || 0,
                          }}
                          draggable
                          onDragEnd={handleMarkerDragEnd}
                          title={storeName.trim() || 'New Store'}
                          description={capturedAddress}
                        />
                      </MapComponent>

                      {/* Text Overlay for Coordinates */}
                      <View style={styles.mapOverlay}>
                        <Text style={[styles.mapOverlayText, { fontWeight: '700', marginBottom: 2 }]}>
                          {storeName.trim() || 'NEW STORE LOCATION'}
                        </Text>
                        <Text style={styles.mapOverlayText} numberOfLines={1}>
                          {capturedAddress}
                        </Text>
                      </View>
                    </View>

                    {/* Address Badge */}
                    <View style={styles.addressBadge}>
                      <View style={styles.addressIconContainer}>
                        <Ionicons name="location" size={20} color="#fff" />
                      </View>
                      <View style={styles.addressInfo}>
                        <Text style={styles.addressLabel}>{storeName.trim() ? storeName.toUpperCase() : 'DETECTED LOCATION'}</Text>
                        <Text style={styles.addressValue} numberOfLines={2}>
                          {capturedAddress || 'Fetching address...'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Verification Status */}
                  <View style={styles.verificationStatus}>
                    <Ionicons name="checkmark-circle" size={16} color="#4caf50" />
                    <Text style={styles.verificationText}>GPS Coordinates Captured Successfully</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Store Image Picker */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Ionicons name="image" size={24} color="#d32f2f" />
                <Text style={styles.cardTitle}>Store Image</Text>
              </View>

              <TouchableOpacity style={styles.imagePickerBtn} onPress={pickImage}>
                {storeImage ? (
                  <View style={styles.imagePreviewContainer}>
                    <Image source={{ uri: storeImage }} style={styles.imagePreview} />
                    <View style={styles.imageEditOverlay}>
                      <Ionicons name="camera" size={20} color="#fff" />
                      <Text style={styles.imageEditText}>Change</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <Ionicons name="camera-outline" size={40} color="#666" />
                    <Text style={styles.imagePlaceholderText}>Take or Pick a Photo</Text>
                    <Text style={styles.imagePlaceholderSubText}>Help identify the store location</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Store Information Card */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Ionicons name="storefront" size={24} color="#d32f2f" />
                <Text style={styles.cardTitle}>Store Information</Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Distribution *</Text>
                <TouchableOpacity
                  style={styles.inputWrapper}
                  onPress={() => setDistModalVisible(true)}
                >
                  <Ionicons name="business-outline" size={20} color="#999" />
                  <Text style={[styles.input, !selectedDistributionId && { color: '#999' }]}>
                    {selectedDistributionId
                      ? distributions.find(d => d.id === selectedDistributionId)?.name
                      : 'Select Distribution'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#999" />
                </TouchableOpacity>
              </View>

              <View style={styles.formGroup}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={styles.label}>Store Address</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="sparkles" size={12} color="#4caf50" />
                    <Text style={{ fontSize: 10, color: '#4caf50', marginLeft: 4, fontWeight: '600' }}>AUTO-DETECTED</Text>
                  </View>
                </View>
                <View style={styles.inputWrapper}>
                  <Ionicons name="location" size={20} color="#666" />
                  <TextInput
                    style={[styles.input, { height: 'auto', minHeight: 45 }]}
                    placeholder="Captured address will appear here"
                    placeholderTextColor="#999"
                    value={capturedAddress}
                    onChangeText={setCapturedAddress}
                    onEndEditing={() => updateCoordsFromAddress(capturedAddress)}
                    multiline
                  />
                  {capturedAddress.length > 0 && (
                    <TouchableOpacity onPress={() => setCapturedAddress('')} style={{ padding: 4 }}>
                      <Ionicons name="close-circle" size={16} color="#999" />
                    </TouchableOpacity>
                  )}
                </View>
                <Text style={styles.helperText}>
                  <Ionicons name="create-outline" size={12} /> Tap to edit if the detected address is incorrect
                </Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Store Name *</Text>
                <View style={[styles.inputWrapper, storeNameError ? styles.inputWrapperError : null]}>
                  <Ionicons name="storefront-outline" size={20} color="#999" />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter store name"
                    placeholderTextColor="#999"
                    value={storeName}
                    onChangeText={(text) => {
                      setStoreName(text);
                      if (storeNameError) setStoreNameError('');
                    }}
                  />
                </View>
                {storeNameError ? (
                  <Text style={styles.errorText}>{storeNameError}</Text>
                ) : null}
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Contact Phone (Optional)</Text>
                <View style={[styles.inputWrapper, phoneError ? styles.inputWrapperError : null]}>
                  <Ionicons name="call-outline" size={20} color="#999" />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter phone number"
                    placeholderTextColor="#999"
                    value={storePhone}
                    keyboardType="phone-pad"
                    onChangeText={(text) => {
                      setStorePhone(text);
                      if (phoneError) setPhoneError('');
                    }}
                  />
                </View>
                {phoneError ? (
                  <Text style={styles.errorText}>{phoneError}</Text>
                ) : null}
              </View>
            </View>

            {/* Info Card */}
            <View style={styles.infoCard}>
              <Ionicons name="information-circle" size={20} color="#d32f2f" />
              <Text style={styles.infoText}>
                The store location will be automatically set to your current GPS coordinates.
              </Text>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleSubmit}
              activeOpacity={0.8}
              disabled={isSubmitting || isLoadingLocation || !!locationError}
            >
              <LinearGradient
                colors={
                  isSubmitting || isLoadingLocation || locationError
                    ? ['#9e9e9e', '#757575']
                    : ['#4caf50', '#2e7d32']
                }
                style={styles.submitBtnGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {isSubmitting ? (
                  <>
                    <ActivityIndicator size="small" color="#fff" />
                    <Text style={styles.submitBtnText}>Adding Store...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={22} color="#fff" />
                    <Text style={styles.submitBtnText}>Add Store</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Success Overlay */}
        <Animated.View
          style={[
            styles.successOverlay,
            {
              opacity: successAnimation,
              transform: [
                {
                  scale: successAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.8, 1],
                  }),
                },
              ],
            },
          ]}
          pointerEvents="none"
        >
          <View style={styles.successContent}>
            <Ionicons name="checkmark-circle" size={80} color="#4caf50" />
            <Text style={styles.successText}>Store Added!</Text>
          </View>
        </Animated.View>

        {/* Distribution Selection Modal */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={distModalVisible}
          onRequestClose={() => setDistModalVisible(false)}
          statusBarTranslucent={true}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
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
                      selectedDistributionId === item.id && styles.modalListItemActive
                    ]}
                    onPress={() => {
                      setSelectedDistributionId(item.id);
                      setDistModalVisible(false);
                    }}
                  >
                    <View style={[
                      styles.modalIcon,
                      selectedDistributionId === item.id && styles.modalIconActive
                    ]}>
                      <Ionicons
                        name="business"
                        size={20}
                        color={selectedDistributionId === item.id ? '#fff' : '#666'}
                      />
                    </View>
                    <View>
                      <Text style={[
                        styles.modalItemText,
                        selectedDistributionId === item.id && styles.modalItemTextActive
                      ]}>
                        {item.name}
                      </Text>
                      <Text style={{ fontSize: 12, color: selectedDistributionId === item.id ? '#d32f2f' : '#666' }}>
                        {item.code}
                      </Text>
                    </View>
                    {selectedDistributionId === item.id && (
                      <Ionicons name="checkmark-circle" size={24} color="#d32f2f" />
                    )}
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

  // Render Store List
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />
      <LoadingOverlay visible={!loading && loadingStores} />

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
          <View style={styles.headerRow}>
            <View style={styles.headerContentList}>
              <Text style={styles.headerTitle}>Stores</Text>
              <Text style={styles.headerSubtitle}>{stats.totalStores || stores.length} Total Stores</Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  headerContentList: {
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
  // Form styles
  keyboardAvoid: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
    marginLeft: 10,
  },
  locationLoading: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  locationLoadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  locationError: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  locationErrorText: {
    marginTop: 12,
    fontSize: 14,
    color: '#ff5252',
    fontWeight: '600',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#ffebee',
    borderRadius: 20,
  },
  retryBtnText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#d32f2f',
  },
  locationSuccess: {
    width: '100%',
  },
  mapVisualContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  mapContainer: {
    height: 180,
    width: '100%',
    position: 'relative',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  mapOverlay: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  mapOverlayText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  addressBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 10,
    shadowColor: '#d32f2f',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  addressIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#d32f2f',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  addressInfo: {
    flex: 1,
  },
  addressLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4caf50',
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  addressValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    lineHeight: 18,
  },
  verificationStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  verificationText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4caf50',
    marginLeft: 6,
  },
  imagePickerBtn: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f5f7fa',
    borderWidth: 1,
    borderColor: '#e8ecf4',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePreviewContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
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
    backgroundColor: 'rgba(0,0,0,0.5)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  imageEditText: {
    color: '#fff',
    marginLeft: 8,
    fontWeight: '600',
    fontSize: 14,
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePlaceholderText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a2e',
    marginTop: 12,
  },
  imagePlaceholderSubText: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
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
  inputWrapperError: {
    borderColor: '#ff5252',
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingLeft: 12,
    fontSize: 15,
    color: '#1a1a2e',
  },
  helperText: {
    fontSize: 12,
    color: '#666',
    marginTop: 6,
    marginLeft: 4,
    fontStyle: 'italic',
  },
  errorText: {
    fontSize: 12,
    color: '#ff5252',
    marginTop: 6,
    marginLeft: 4,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffebee',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#d32f2f',
    marginLeft: 12,
    lineHeight: 18,
  },
  submitBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#4caf50',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  submitBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    marginLeft: 8,
  },
  successOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  successContent: {
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 30,
    borderRadius: 20,
  },
  successText: {
    marginTop: 20,
    fontSize: 24,
    fontWeight: '700',
    color: '#4caf50',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    minHeight: '40%',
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

