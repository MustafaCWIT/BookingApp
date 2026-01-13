import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    StatusBar,
    Alert,
    ActivityIndicator,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    Animated,
    Image,
    Keyboard,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../lib/supabase';
import { LinearGradient } from 'expo-linear-gradient';
import { MapComponent, MapMarker } from '../../components/MapComponent';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useStores, Store } from '../../contexts/StoresContext';
import { StoreImage } from '../../components/StoreImage';
import { useDistributions } from '../../contexts/DistributionsContext';
import { DistributionSelector, DistributionBadge } from '../../components/DistributionSelector';
import { Distribution } from '../../lib/supabase';
import { LoadingOverlay } from '../../components/LoadingOverlay';
import { useRef } from 'react'; const RegisterScreen = () => {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const [showRegisterForm, setShowRegisterForm] = useState(false);
    const { addStore, updateStore, deleteStore, getRegisteredStores, refreshStores, loading: storesLoading, stores } = useStores();
    const [editingStore, setEditingStore] = useState<Store | null>(null);
    const [distributionModalVisible, setDistributionModalVisible] = useState(false);
    const { distributions, selectedDistribution, selectDistribution, loading: distsLoading } = useDistributions();
    const registeredStores = useMemo(() => getRegisteredStores(), [stores, selectedDistribution]);

    // ... existing code ...

    const handleEdit = useCallback((store: Store) => {
        setEditingStore(store);
        setStoreName(store.name);
        setCustomerName(store.customerName || '');
        setPhoneNumber(store.phone);
        setCapturedAddress(store.address); setLatitude(store.latitude);
        setLongitude(store.longitude);
        setStoreImage(store.imageUrl || null);
        setSelectedDistId(store.distributionId || null);

        // Reset errors
        setStoreNameError('');
        setCustomerNameError('');
        setPhoneError('');
        setDistError('');

        setShowRegisterForm(true);
    }, []);

    const handleDelete = useCallback((storeId: string, storeName: string) => {
        Alert.alert(
            'Delete Store',
            `Are you sure you want to delete "${storeName}"?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteStore(storeId);
                            Alert.alert('Success', 'Store deleted successfully');
                        } catch (error) {
                            Alert.alert('Error', 'Failed to delete store');
                        }
                    },
                },
            ]
        );
    }, [deleteStore]);

    const [storeName, setStoreName] = useState('');
    const [customerName, setCustomerName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [capturedAddress, setCapturedAddress] = useState<string>(''); // State to hold reverse geocoded address
    const [latitude, setLatitude] = useState<number | null>(null);
    const [longitude, setLongitude] = useState<number | null>(null);
    const [isLoadingLocation, setIsLoadingLocation] = useState(false);
    const [locationError, setLocationError] = useState('');
    const [storeNameError, setStoreNameError] = useState('');
    const [customerNameError, setCustomerNameError] = useState('');
    const [phoneError, setPhoneError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [storeImage, setStoreImage] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    // Distribution State (hook called above near other hooks)
    const loading = storesLoading || distsLoading || isSubmitting || isUploading;
    const [selectedDistId, setSelectedDistId] = useState<string | null>(null);
    const [distModalVisible, setDistModalVisible] = useState(false);
    const [distError, setDistError] = useState('');



    // Default distribution to global selected one when opening form
    useEffect(() => {
        if (showRegisterForm && !editingStore && selectedDistribution) {
            setSelectedDistId(selectedDistribution.id);
        }
    }, [showRegisterForm, editingStore, selectedDistribution]);

    const successAnimation = new Animated.Value(0);
    const alertShowingRef = useRef(false);

    const showAlert = (title: string, message: string, buttons?: any[]) => {
        if (alertShowingRef.current) return;
        alertShowingRef.current = true;

        const wrappedButtons = buttons ? buttons.map(btn => ({
            ...btn,
            onPress: () => {
                alertShowingRef.current = false;
                if (btn.onPress) btn.onPress();
            }
        })) : [{
            text: 'OK',
            onPress: () => { alertShowingRef.current = false; }
        }];

        Alert.alert(title, message, wrappedButtons);
    };

    const takePhoto = async () => {
        try {
            // Request camera permissions
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission needed', 'Please grant permission to access your camera.');
                return;
            }

            const result = await ImagePicker.launchCameraAsync({
                allowsEditing: true,
                aspect: [4, 3],
                quality: 0.5, // Compress for faster upload
            });

            if (!result.canceled) {
                setStoreImage(result.assets[0].uri);
            }
        } catch (error) {
            Alert.alert('Error', 'Failed to take photo');
        }
    };

    const pickImageFromGallery = async () => {
        try {
            // Request permissions
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission needed', 'Please grant permission to access your photos.');
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [4, 3],
                quality: 0.5, // Compress for faster upload
            });

            if (!result.canceled) {
                setStoreImage(result.assets[0].uri);
            }
        } catch (error) {
            Alert.alert('Error', 'Failed to pick image');
        }
    };

    const showImagePickerOptions = () => {
        Alert.alert(
            'Add Store Photo',
            'Choose an option',
            [
                { text: 'Take Photo', onPress: takePhoto },
                { text: 'Choose from Gallery', onPress: pickImageFromGallery },
                { text: 'Cancel', style: 'cancel' },
            ]
        );
    };

    const uploadImage = async (uri: string) => {
        try {
            const response = await fetch(uri);
            const blob = await response.blob();
            const arrayBuffer = await new Response(blob).arrayBuffer();

            // Generate unique filename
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

    // Initial location request when form is opened
    useEffect(() => {
        if (showRegisterForm && !editingStore) { // Only request location if not editing
            requestLocationAndCapture();
        }
    }, [showRegisterForm, editingStore]);

    const requestLocationAndCapture = async () => {
        setIsLoadingLocation(true);
        setLocationError('');

        try {
            // Request location permissions
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                setLocationError('Location permission denied');
                showAlert(
                    'Location Permission Required',
                    'Please enable location access to register a customer store.',
                    [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Retry', onPress: requestLocationAndCapture },
                    ]
                );
                setIsLoadingLocation(false);
                return;
            }

            // Check if location services are enabled
            const isLocationEnabled = await Location.hasServicesEnabledAsync();
            if (!isLocationEnabled) {
                setLocationError('Location services disabled');
                showAlert(
                    'Location Services Disabled',
                    'Please enable location services in your device settings to continue.',
                );
                setIsLoadingLocation(false);
                return;
            }

            // Get current location
            const location = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
            });

            setLatitude(location.coords.latitude);
            setLongitude(location.coords.longitude);
            setLocationError('');

            // Reverse Geocode to get address name
            await updateAddressFromCoords(location.coords.latitude, location.coords.longitude);

        } catch (error) {
            setLocationError('Failed to get location');
            showAlert(
                'Location Error',
                'Unable to get your location. Please ensure location services are enabled and try again.',
                [
                    { text: 'Cancel', style: 'cancel' },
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

    const validateForm = () => {
        let isValid = true;

        if (!storeName.trim()) {
            setStoreNameError('Store name is required');
            isValid = false;
        } else {
            setStoreNameError('');
        }

        if (!customerName.trim()) {
            setCustomerNameError('Customer name is required');
            isValid = false;
        } else {
            setCustomerNameError('');
        }

        if (!phoneNumber.trim()) {
            setPhoneError('Phone number is required');
            isValid = false;
        } else {

            const pakPhoneRegex = /^((\+92)|(92)|0)?3\d{9}$/;

            if (!pakPhoneRegex.test(phoneNumber.replace(/\s/g, ''))) {
                setPhoneError('Invalid Phone Number. Use 03xx-xxxxxxx');
                isValid = false;
            } else {
                setPhoneError('');
            }
        }

        if (!selectedDistId) {
            setDistError('Distribution is required');
            isValid = false;
        } else {
            setDistError('');
        }

        return isValid;
    };

    const executeSubmit = async (lat: number, lon: number) => {
        setIsSubmitting(true);
        try {
            let imageUrl = null;
            if (storeImage) {
                setIsUploading(true);
                try {
                    imageUrl = await uploadImage(storeImage);
                } catch (err) {
                    showAlert('Upload Failed', 'Failed to upload store image. Proceeding without image.');
                } finally {
                    setIsUploading(false);
                }
            }

            if (editingStore) {
                // Update existing store
                await updateStore(editingStore.id, {
                    name: storeName.trim(),
                    customerName: customerName.trim(),
                    address: capturedAddress || 'Registered Location',
                    phone: phoneNumber.trim(),
                    latitude: lat,
                    longitude: lon,
                    imageUrl: imageUrl || undefined,
                    distributionId: selectedDistId!,
                });
            } else {
                // Add store to context
                await addStore({
                    name: storeName.trim(),
                    customerName: customerName.trim(),
                    address: capturedAddress || 'Registered Location',
                    phone: phoneNumber.trim(),
                    latitude: lat,
                    longitude: lon,
                    imageUrl: imageUrl || undefined,
                    distributionId: selectedDistId!,
                });
            }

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

            // Show success message
            showAlert(
                'Success!',
                `Customer store "${storeName.trim()}" has been ${editingStore ? 'updated' : 'registered'} successfully!`,
                [
                    {
                        text: 'OK',
                        onPress: () => {
                            setStoreName('');
                            setCustomerName('');
                            setPhoneNumber('');
                            setStoreImage(null);
                            setSelectedDistId(null);
                            setEditingStore(null);
                            setShowRegisterForm(false);
                        },
                    },
                ]
            );
        } catch (error) {
            showAlert('Error', 'Failed to register customer store. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = async () => {
        Keyboard.dismiss();
        if (!validateForm()) {
            return;
        }

        if (latitude === null || longitude === null) {
            showAlert(
                'Location Missing',
                'Your current location has not been captured. Would you like to continue anyway with default coordinates?',
                [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Retry GPS', onPress: requestLocationAndCapture },
                    {
                        text: 'Continue Anyway',
                        onPress: () => executeSubmit(0, 0),
                        style: 'destructive'
                    },
                ]
            );
            return;
        }

        await executeSubmit(latitude, longitude);
    };

    const formatCoordinate = (value: number | null, type: 'lat' | 'lon') => {
        if (value === null) return '---';
        const direction = type === 'lat' ? (value >= 0 ? 'N' : 'S') : (value >= 0 ? 'E' : 'W');
        return `${Math.abs(value).toFixed(6)}° ${direction}`;
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#1a73e8" translucent={false} />
            <LoadingOverlay visible={loading} />

            {/* Header */}
            <LinearGradient colors={['#1a73e8', '#0d47a1']} style={[styles.header, { paddingTop: insets.top }]}>
                {!showRegisterForm ? (
                    <View style={styles.headerContent}>
                        <View style={styles.headerRow}>
                            <Text style={styles.headerTitle}>Customer Registration</Text>
                        </View>
                        <DistributionBadge onPress={() => setDistributionModalVisible(true)} hideArrow={true} />
                    </View>
                ) : (
                    <View style={styles.headerRow}>
                        <TouchableOpacity onPress={() => {
                            setShowRegisterForm(false);
                            setEditingStore(null);
                            // Reset form fields
                            setStoreName('');
                            setCustomerName('');
                            setPhoneNumber('');
                            setStoreImage(null);
                            setSelectedDistId(null);
                            // Reset errors
                            setStoreNameError('');
                            setCustomerNameError('');
                            setPhoneError('');
                            setDistError('');
                        }} style={styles.headerActionBtn}>
                            <Ionicons name="arrow-back" size={24} color="#fff" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitleCentered}>{editingStore ? 'Edit Store Details' : 'Register New Store'}</Text>
                        <View style={{ width: 40 }} />
                    </View>
                )}
            </LinearGradient>

            {!showRegisterForm ? (
                <View style={styles.listContainer}>
                    {registeredStores.length > 0 ? (
                        <ScrollView contentContainerStyle={styles.listContent}>
                            <Text style={styles.sectionTitle}>Your Registered Stores</Text>
                            {registeredStores.map((store) => (
                                <View key={store.id} style={styles.storeCard}>
                                    <View style={styles.storeImageContainer}>
                                        {store.imageUrl ? (
                                            <StoreImage uri={store.imageUrl} style={styles.storeListImage} />
                                        ) : (
                                            <View style={styles.storeListIconPlaceholder}>
                                                <Ionicons name="storefront" size={24} color="#1a73e8" />
                                            </View>
                                        )}
                                    </View>
                                    <View style={styles.storeDetails}>
                                        <Text style={styles.storeName}>{store.name}</Text>
                                        {store.customerName && (
                                            <Text style={styles.customerName}>
                                                <Ionicons name="person" size={12} /> {store.customerName}
                                            </Text>
                                        )}

                                        <View style={styles.storeAddressContainer}>
                                            <Ionicons name="location" size={12} color="#666" style={styles.storeAddressIcon} />
                                            <Text style={styles.storeAddressText} numberOfLines={2}>
                                                {store.address}
                                            </Text>
                                        </View>
                                        <View style={styles.storeAddressContainer}>
                                            <Ionicons name="call" size={12} color="#666" style={styles.storeAddressIcon} />
                                            <Text style={styles.storeAddressText}>
                                                {store.phone}
                                            </Text>
                                        </View>
                                    </View>
                                    <View style={styles.storeActions}>
                                        <TouchableOpacity
                                            style={styles.editButton}
                                            onPress={() => handleEdit(store)}
                                        >
                                            <Ionicons name="create-outline" size={20} color="#1a73e8" />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={styles.deleteButton}
                                            onPress={() => handleDelete(store.id, store.name)}
                                        >
                                            <Ionicons name="trash-outline" size={20} color="#ff4444" />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ))}
                        </ScrollView>
                    ) : (
                        <View style={styles.emptyState}>
                            <Ionicons name="storefront-outline" size={64} color="#ccc" />
                            <Text style={styles.emptyStateText}>No stores registered yet.</Text>
                            <Text style={styles.emptyStateSubtext}>Register your first customer store to get started.</Text>
                        </View>
                    )}

                    <TouchableOpacity
                        style={styles.fab}
                        onPress={() => setShowRegisterForm(true)}
                        activeOpacity={0.8}
                    >
                        <LinearGradient
                            colors={['#1a73e8', '#0d47a1']}
                            style={styles.fabGradient}
                        >
                            <Ionicons name="add" size={30} color="#fff" />
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            ) : (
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
                            <View style={styles.cardHeader}>
                                <Ionicons name="location-sharp" size={24} color="#1a73e8" />
                                <Text style={styles.cardTitle}>Location Status</Text>
                            </View>

                            {isLoadingLocation ? (
                                <View style={styles.locationLoading}>
                                    <ActivityIndicator size="large" color="#1a73e8" />
                                </View>
                            ) : locationError ? (
                                <View style={styles.locationError}>
                                    <Ionicons name="alert-circle" size={48} color="#ff5252" />
                                    <Text style={styles.locationErrorText}>{locationError}</Text>
                                    <TouchableOpacity style={styles.retryBtn} onPress={requestLocationAndCapture}>
                                        <Ionicons name="refresh" size={18} color="#1a73e8" />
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
                                                    key={`${latitude}-${longitude}-${storeName}`} // Force update when pos or name changes
                                                    coordinate={{
                                                        latitude: latitude || 0,
                                                        longitude: longitude || 0,
                                                    }}
                                                    draggable
                                                    onDragEnd={handleMarkerDragEnd}
                                                    title={storeName.trim() || 'New Customer Store'}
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
                            <View style={styles.cardHeader}>
                                <Ionicons name="image" size={24} color="#1a73e8" />
                                <Text style={styles.cardTitle}>Store Image</Text>
                            </View>

                            <TouchableOpacity style={styles.imagePickerBtn} onPress={showImagePickerOptions}>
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
                            <View style={styles.cardHeader}>
                                <Ionicons name="storefront" size={24} color="#1a73e8" />
                                <Text style={styles.cardTitle}>Store Information</Text>
                            </View>

                            <View style={styles.formGroup}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                    <Text style={styles.label}>Store Address</Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        <Ionicons name="sparkles" size={12} color="#4caf50" />
                                        <Text style={{ fontSize: 10, color: '#4caf50', marginLeft: 4, fontWeight: '600' }}>AUTO-DETECTED</Text>
                                    </View>
                                </View>
                                <View style={[styles.inputWrapper, { backgroundColor: '#f0f7ff', borderColor: '#bbdefb' }]}>
                                    <Ionicons name="location" size={20} color="#1a73e8" />
                                    <TextInput
                                        style={[styles.input, { color: '#0d47a1', height: 'auto', minHeight: 45 }]}
                                        placeholder="Captured address will appear here"
                                        placeholderTextColor="#90caf9"
                                        value={capturedAddress}
                                        onChangeText={setCapturedAddress}
                                        onEndEditing={() => updateCoordsFromAddress(capturedAddress)}
                                        multiline
                                    />
                                    {capturedAddress.length > 0 && (
                                        <TouchableOpacity onPress={() => setCapturedAddress('')} style={{ padding: 4 }}>
                                            <Ionicons name="close-circle" size={16} color="#90caf9" />
                                        </TouchableOpacity>
                                    )}
                                </View>
                                <Text style={styles.helperText}>
                                    <Ionicons name="create-outline" size={12} /> Tap to edit if the detected address is incorrect
                                </Text>
                            </View>

                            {/* Distribution Selection */}
                            <View style={styles.formGroup}>
                                <Text style={styles.label}>Distribution *</Text>
                                <TouchableOpacity
                                    style={[styles.inputWrapper, distError ? styles.inputWrapperError : null]}
                                    onPress={() => setDistModalVisible(true)}
                                >
                                    <Ionicons name="business-outline" size={20} color="#999" />
                                    <Text style={[styles.input, { paddingVertical: 14 }, !selectedDistId && { color: '#999' }]}>
                                        {selectedDistId
                                            ? distributions.find(d => d.id === selectedDistId)?.name
                                            : 'Select Distribution'}
                                    </Text>
                                    <Ionicons name="chevron-down" size={20} color="#999" />
                                </TouchableOpacity>
                                {distError ? (
                                    <Text style={styles.errorText}>{distError}</Text>
                                ) : null}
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
                                <Text style={styles.label}>Customer Name *</Text>
                                <View style={[styles.inputWrapper, customerNameError ? styles.inputWrapperError : null]}>
                                    <Ionicons name="person-outline" size={20} color="#999" />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Enter customer name"
                                        placeholderTextColor="#999"
                                        value={customerName}
                                        onChangeText={(text) => {
                                            setCustomerName(text);
                                            if (customerNameError) setCustomerNameError('');
                                        }}
                                    />
                                </View>
                                {customerNameError ? (
                                    <Text style={styles.errorText}>{customerNameError}</Text>
                                ) : null}
                            </View>

                            <View style={styles.formGroup}>
                                <Text style={styles.label}>Contact Phone *</Text>
                                <View style={[styles.inputWrapper, phoneError ? styles.inputWrapperError : null]}>
                                    <Ionicons name="call-outline" size={20} color="#999" />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Enter phone number"
                                        placeholderTextColor="#999"
                                        value={phoneNumber}
                                        keyboardType="phone-pad"
                                        onChangeText={(text) => {
                                            setPhoneNumber(text);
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
                            <Ionicons name="information-circle" size={20} color="#1a73e8" />
                            <Text style={styles.infoText}>
                                The store location will be automatically set to your current GPS coordinates.
                            </Text>
                        </View>

                        {/* Submit Button */}
                        <TouchableOpacity
                            style={styles.submitBtn}
                            onPress={handleSubmit}
                            activeOpacity={0.8}
                            disabled={isSubmitting}
                        >
                            <LinearGradient
                                colors={
                                    isSubmitting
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
                                        <Text style={styles.submitBtnText}>Registering...</Text>
                                    </>
                                ) : (
                                    <>
                                        <Ionicons name="checkmark-circle" size={22} color="#fff" />
                                        <Text style={styles.submitBtnText}>Register Customer Store</Text>
                                    </>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>
                    </ScrollView>
                </KeyboardAvoidingView>
            )}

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
                    <Text style={styles.successText}>Registered!</Text>
                </View>
            </Animated.View>

            {/* Distribution Selection Modal */}
            <DistributionSelector
                visible={distModalVisible}
                onClose={() => setDistModalVisible(false)}
                distributions={distributions}
                onSelect={(dist: Distribution) => {
                    setSelectedDistId(dist.id);
                    setDistModalVisible(false);
                    if (distError) setDistError('');
                }}
                selectedDistributionId={selectedDistId || undefined}
            />

            {/* Global Distribution Selector Modal (from header badge) */}
            <DistributionSelector
                visible={distributionModalVisible}
                onClose={() => setDistributionModalVisible(false)}
                distributions={distributions}
                onSelect={(dist: Distribution) => {
                    selectDistribution(dist);
                    setDistributionModalVisible(false);
                }}
                selectedDistributionId={selectedDistribution?.id}
                title="Switch Distribution"
                subtext="Stores will be filtered by this distribution"
            />
        </View >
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
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
        minHeight: 40,
    },
    headerContent: {
        width: '100%',
    },
    headerContentList: {
        flex: 1,
    },
    headerActionBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: '700',
        color: '#fff',
        textAlign: 'center',
    },
    headerTitleCentered: {
        fontSize: 22,
        fontWeight: '700',
        color: '#fff',
        textAlign: 'center',
        flex: 1,
    },
    headerSubtitle: { // This style is no longer used but kept for consistency with the provided snippet.
        fontSize: 14,
        color: 'rgba(255,255,255,0.8)',
        textAlign: 'center',
    },
    listContainer: {
        flex: 1,
        position: 'relative',
    },
    listContent: {
        padding: 16,
        paddingBottom: 100,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1a1a2e',
        marginBottom: 16,
        marginLeft: 4,
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 40,
        marginTop: 60,
    },
    emptyStateText: {
        fontSize: 18,
        fontWeight: '600',
        color: '#1a1a2e',
        marginTop: 16,
    },
    emptyStateSubtext: {
        fontSize: 14,
        color: '#666',
        textAlign: 'center',
        marginTop: 8,
        lineHeight: 20,
    },
    storeCard: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        borderRadius: 14,
        padding: 12,
        marginBottom: 10,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    storeImageContainer: {
        width: 50,
        height: 50,
        borderRadius: 25,
        overflow: 'hidden',
        marginRight: 16,
    },
    storeListImage: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    storeListIconPlaceholder: {
        width: '100%',
        height: '100%',
        backgroundColor: '#e3f2fd',
        justifyContent: 'center',
        alignItems: 'center',
    },
    storeIcon: { // Keep for backward compatibility if erroneously referenced elsewhere, or remove if specific
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: '#e3f2fd',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    storeActions: {
        flexDirection: 'row',
        alignItems: 'center',
        marginLeft: 'auto',
    },
    editButton: {
        padding: 8,
    },
    deleteButton: {
        padding: 8,
    },
    storeDetails: {
        flex: 1,
    },
    storeName: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1a1a2e',
        marginBottom: 4,
    },
    customerName: {
        fontSize: 14,
        color: '#666',
        marginBottom: 4,
    },
    storeAddressContainer: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 2,
    },
    storeAddressIcon: {
        marginTop: 2,
        marginRight: 4,
    },
    storeAddressText: {
        fontSize: 12,
        color: '#666',
        flex: 1,
        lineHeight: 18,
    },
    fab: {
        position: 'absolute',
        bottom: 24,
        right: 20,
        borderRadius: 28,
        elevation: 8,
        shadowColor: '#1a73e8',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
    },
    fabGradient: {
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
    },
    formHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    backButton: {
        padding: 8,
        marginRight: 12,
        marginLeft: -8,
    },
    formTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1a1a2e',
    },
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
    cardHeader: {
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
        backgroundColor: '#e3f2fd',
        borderRadius: 20,
    },
    retryBtnText: {
        marginLeft: 6,
        fontSize: 14,
        fontWeight: '600',
        color: '#1a73e8',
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
    coordinatesGrid: {
        flexDirection: 'row',
        marginBottom: 16,
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 12,
        // Shadow for depth
        shadowColor: '#1a73e8',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    coordinateBox: {
        flex: 1,
        alignItems: 'center',
    },
    coordinateDivider: {
        width: 1,
        backgroundColor: '#e0e0e0',
        height: '80%',
        alignSelf: 'center',
        marginHorizontal: 8,
    },
    coordinateLabel: {
        fontSize: 10,
        fontWeight: '700',
        color: '#666',
        marginBottom: 4,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    coordinateValueMajor: {
        fontSize: 15,
        fontWeight: '800',
        color: '#1a73e8',
    },
    addressBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 10,
        shadowColor: '#1a73e8',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    addressIconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#1a73e8',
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
    // Old styles to keep or override if needed
    coordinateRow: {
        paddingVertical: 10,
        paddingHorizontal: 16,
        backgroundColor: '#f5f7fa',
        borderRadius: 12,
        marginBottom: 8,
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
        backgroundColor: '#e3f2fd',
        borderRadius: 12,
        padding: 16,
        marginBottom: 24,
    },
    infoText: {
        flex: 1,
        fontSize: 13,
        color: '#1a73e8',
        marginLeft: 12,
        lineHeight: 18,
    },
    submitBtn: {
        borderRadius: 16,
        overflow: 'hidden',
        shadowColor: '#1a73e8',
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
        zIndex: 1000,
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
});

export default RegisterScreen;
