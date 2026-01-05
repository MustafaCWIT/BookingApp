import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useStores } from '../../contexts/StoresContext';

const RegisterScreen = () => {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const { addStore } = useStores();

    const [storeName, setStoreName] = useState('');
    const [customerName, setCustomerName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState(''); // New state for phone
    const [latitude, setLatitude] = useState<number | null>(null);
    const [longitude, setLongitude] = useState<number | null>(null);
    const [isLoadingLocation, setIsLoadingLocation] = useState(false);
    const [locationError, setLocationError] = useState('');
    const [storeNameError, setStoreNameError] = useState('');
    const [customerNameError, setCustomerNameError] = useState('');
    const [phoneError, setPhoneError] = useState(''); // New state for phone error
    const [isSubmitting, setIsSubmitting] = useState(false);

    const successAnimation = new Animated.Value(0);

    useEffect(() => {
        requestLocationAndCapture();
    }, []);

    const requestLocationAndCapture = async () => {
        setIsLoadingLocation(true);
        setLocationError('');

        try {
            // Request location permissions
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                setLocationError('Location permission denied');
                Alert.alert(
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
                Alert.alert(
                    'Location Services Disabled',
                    'Please enable location services in your device settings to continue.',
                    [{ text: 'OK' }]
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
        } catch (error) {
            setLocationError('Failed to get location');
            Alert.alert(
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
            setPhoneError('');
        }

        if (latitude === null || longitude === null) {
            Alert.alert('Location Required', 'Please wait for location to be captured or retry.');
            isValid = false;
        }

        return isValid;
    };

    const handleSubmit = async () => {
        if (!validateForm()) {
            return;
        }

        setIsSubmitting(true);

        try {
            // Add store to context
            await addStore({
                name: storeName.trim(),
                customerName: customerName.trim(), // Explicitly passing customer name
                address: 'Registered by Booker', // Resetting address to default or capturing a real one if needed later
                phone: phoneNumber.trim(),
                latitude: latitude!,
                longitude: longitude!,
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

            // Show success message
            Alert.alert(
                'Success!',
                `Customer store "${storeName.trim()}" has been registered successfully!`,
                [
                    {
                        text: 'OK',
                        onPress: () => {
                            // Clear form
                            setStoreName('');
                            setCustomerName('');
                            setPhoneNumber('');

                            // Navigate to products tab
                            router.push('/(tabs)/products');
                        },
                    },
                ]
            );
        } catch (error) {
            Alert.alert('Error', 'Failed to register customer store. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const formatCoordinate = (value: number | null, type: 'lat' | 'lon') => {
        if (value === null) return '---';
        const direction = type === 'lat' ? (value >= 0 ? 'N' : 'S') : (value >= 0 ? 'E' : 'W');
        return `${Math.abs(value).toFixed(6)}° ${direction}`;
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#1a73e8" translucent={false} />

            {/* Header */}
            <LinearGradient colors={['#1a73e8', '#0d47a1']} style={[styles.header, { paddingTop: insets.top }]}>
                <View style={styles.headerContent}>
                    <Text style={styles.headerTitle}>Register Customer</Text>
                </View>
                <Text style={styles.headerSubtitle}>Add a new customer store with location</Text>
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
                        <View style={styles.cardHeader}>
                            <Ionicons name="location-sharp" size={24} color="#1a73e8" />
                            <Text style={styles.cardTitle}>Location Status</Text>
                        </View>

                        {isLoadingLocation ? (
                            <View style={styles.locationLoading}>
                                <ActivityIndicator size="large" color="#1a73e8" />
                                <Text style={styles.locationLoadingText}>Capturing your location...</Text>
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
                                <View style={styles.locationSuccessIcon}>
                                    <Ionicons name="checkmark-circle" size={48} color="#4caf50" />
                                </View>
                                <View style={styles.coordinatesContainer}>
                                    <View style={styles.coordinateRow}>
                                        <Text style={styles.coordinateLabel}>Latitude:</Text>
                                        <Text style={styles.coordinateValue}>{formatCoordinate(latitude, 'lat')}</Text>
                                    </View>
                                    <View style={styles.coordinateRow}>
                                        <Text style={styles.coordinateLabel}>Longitude:</Text>
                                        <Text style={styles.coordinateValue}>{formatCoordinate(longitude, 'lon')}</Text>
                                    </View>
                                </View>
                            </View>
                        )}
                    </View>

                    {/* Store Information Card */}
                    <View style={styles.card}>
                        <View style={styles.cardHeader}>
                            <Ionicons name="storefront" size={24} color="#1a73e8" />
                            <Text style={styles.cardTitle}>Store Information</Text>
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
        paddingBottom: 24,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        paddingTop: 10,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
        marginBottom: 8,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#fff',
        textAlign: 'center',
    },
    headerSubtitle: {
        fontSize: 14,
        color: 'rgba(255,255,255,0.9)',
        textAlign: 'center',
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
        alignItems: 'center',
    },
    locationSuccessIcon: {
        marginBottom: 16,
    },
    coordinatesContainer: {
        width: '100%',
    },
    coordinateRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 16,
        backgroundColor: '#f5f7fa',
        borderRadius: 12,
        marginBottom: 8,
    },
    coordinateLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#666',
    },
    coordinateValue: {
        fontSize: 14,
        fontWeight: '700',
        color: '#1a73e8',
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
    },
    successText: {
        fontSize: 28,
        fontWeight: '700',
        color: '#fff',
        marginTop: 16,
    },
});

export default RegisterScreen;
