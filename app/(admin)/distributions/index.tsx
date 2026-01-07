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
import { useAdmin, AdminDistribution } from '../../../contexts/AdminContext';
import { useRouter } from 'expo-router';

export default function DistributionsScreen() {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const { distributions, loading, refreshData, addDistribution, updateDistribution, toggleDistributionStatus, deleteDistribution } = useAdmin();
    const [searchQuery, setSearchQuery] = useState('');

    // Edit/Add State
    const [modalVisible, setModalVisible] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Form State
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [description, setDescription] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Status updating state
    const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const filteredDistributions = searchQuery.trim()
        ? distributions.filter(d => {
            const query = searchQuery.trim().toLowerCase();
            return (
                d.name.toLowerCase().includes(query) ||
                d.code.toLowerCase().includes(query)
            );
        })
        : distributions;

    const resetForm = () => {
        setName('');
        setCode('');
        setDescription('');
        setIsEditing(false);
        setEditingId(null);
    };

    const handleAddPress = () => {
        resetForm();
        setModalVisible(true);
    };

    const handleEditPress = (dist: AdminDistribution) => {
        setName(dist.name);
        setCode(dist.code);
        setDescription(dist.description || '');
        setEditingId(dist.id);
        setIsEditing(true);
        setModalVisible(true);
    };

    const handleCardPress = (dist: AdminDistribution) => {
        router.push({
            pathname: "/(admin)/distributions/[id]",
            params: { id: dist.id }
        });
    };

    const handleSubmit = async () => {
        if (!name.trim()) {
            Alert.alert('Error', 'Distribution Name is required');
            return;
        }
        if (!code.trim()) {
            Alert.alert('Error', 'Distribution Code is required');
            return;
        }

        setIsSubmitting(true);
        try {
            if (isEditing && editingId) {
                await updateDistribution(editingId, {
                    name: name.trim(),
                    code: code.trim(),
                    description: description.trim() || undefined,
                });
                Alert.alert('Success', 'Distribution updated successfully');
            } else {
                await addDistribution({
                    name: name.trim(),
                    code: code.trim(),
                    description: description.trim() || undefined,
                });
                Alert.alert('Success', 'Distribution added successfully');
            }
            setModalVisible(false);
            resetForm();
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to save distribution');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleToggleStatus = (dist: AdminDistribution) => {
        const newStatus = !dist.isActive;
        const actionText = newStatus ? 'activate' : 'deactivate';

        Alert.alert(
            `${newStatus ? 'Activate' : 'Deactivate'} Distribution`,
            `Are you sure you want to ${actionText} ${dist.name}?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: newStatus ? 'Activate' : 'Deactivate',
                    style: newStatus ? 'default' : 'destructive',
                    onPress: async () => {
                        setUpdatingStatusId(dist.id);
                        try {
                            await toggleDistributionStatus(dist.id, newStatus);
                            Alert.alert('Success', `${dist.name} has been ${newStatus ? 'activated' : 'deactivated'}`);
                        } catch (error) {
                            Alert.alert('Error', `Failed to ${actionText} distribution`);
                        } finally {
                            setUpdatingStatusId(null);
                        }
                    },
                },
            ]
        );
    };

    const handleDelete = (dist: AdminDistribution) => {
        Alert.alert(
            'Delete Distribution',
            `Are you sure you want to delete ${dist.name}?\n\nThis cannot be undone and is only possible if there are no users, stores, or products linked to it.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        setDeletingId(dist.id);
                        try {
                            await deleteDistribution(dist.id);
                            Alert.alert('Success', 'Distribution deleted successfully');
                        } catch (error: any) {
                            Alert.alert('Cannot Delete', error.message);
                        } finally {
                            setDeletingId(null);
                        }
                    },
                },
            ]
        );
    };

    const renderDistributionCard = ({ item }: { item: AdminDistribution }) => (
        <TouchableOpacity
            style={styles.card}
            activeOpacity={0.9}
            onPress={() => handleCardPress(item)}
        >
            <View style={styles.cardContent}>
                <View style={styles.cardHeader}>
                    <View style={styles.iconContainer}>
                        <Ionicons name="business" size={24} color="#fff" />
                    </View>
                    <View style={styles.headerInfo}>
                        <View style={styles.nameRow}>
                            <Text style={styles.title}>{item.name}</Text>
                            <View style={[styles.statusBadge, { backgroundColor: item.isActive ? '#e8f5e9' : '#ffebee' }]}>
                                <View style={[styles.statusDot, { backgroundColor: item.isActive ? '#4caf50' : '#f44336' }]} />
                                <Text style={[styles.statusText, { color: item.isActive ? '#4caf50' : '#f44336' }]}>
                                    {item.isActive ? 'Active' : 'Inactive'}
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.code}>Code: {item.code}</Text>
                    </View>
                </View>

                {item.description && (
                    <Text style={styles.description}>{item.description}</Text>
                )}

                <View style={styles.divider} />

                <View style={styles.statsRow}>
                    <View style={styles.statItem}>
                        <Ionicons name="people-outline" size={18} color="#2196f3" />
                        <Text style={styles.statValue}>{item.userCount}</Text>
                        <Text style={styles.statLabel}>Users</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statItem}>
                        <Ionicons name="storefront-outline" size={18} color="#9c27b0" />
                        <Text style={styles.statValue}>{item.storeCount}</Text>
                        <Text style={styles.statLabel}>Stores</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statItem}>
                        <Ionicons name="cube-outline" size={18} color="#ff9800" />
                        <Text style={styles.statValue}>{item.productCount}</Text>
                        <Text style={styles.statLabel}>Products</Text>
                    </View>
                </View>

                <View style={styles.actionsRow}>
                    <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={(e) => {
                            e.stopPropagation();
                            handleEditPress(item);
                        }}
                    >
                        <Ionicons name="create-outline" size={20} color="#1a73e8" />
                        <Text style={styles.actionBtnText}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionBtn, styles.toggleBtn, { backgroundColor: item.isActive ? '#ffebee' : '#e8f5e9' }]}
                        onPress={(e) => {
                            e.stopPropagation();
                            handleToggleStatus(item);
                        }}
                        disabled={updatingStatusId === item.id}
                    >
                        <Ionicons
                            name={item.isActive ? 'ban-outline' : 'checkmark-circle-outline'}
                            size={20}
                            color={item.isActive ? '#f44336' : '#4caf50'}
                        />
                        <Text style={[styles.actionBtnText, { color: item.isActive ? '#f44336' : '#4caf50' }]}>
                            {updatingStatusId === item.id ? 'Updating...' : (item.isActive ? 'Deactivate' : 'Activate')}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionBtn, styles.deleteBtn]}
                        onPress={(e) => {
                            e.stopPropagation();
                            handleDelete(item);
                        }}
                        disabled={deletingId === item.id}
                    >
                        {deletingId === item.id ? (
                            <ActivityIndicator size="small" color="#f44336" />
                        ) : (
                            <Ionicons name="trash-outline" size={20} color="#f44336" />
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

            <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
                <View style={styles.headerRow}>
                    <View style={styles.headerContent}>
                        <Text style={styles.headerTitle}>Distributions</Text>
                        <Text style={styles.headerSubtitle}>{distributions.length} Total</Text>
                    </View>
                    <TouchableOpacity
                        style={styles.headerAddBtn}
                        onPress={handleAddPress}
                    >
                        <Ionicons name="add" size={24} color="#fff" />
                    </TouchableOpacity>
                </View>
            </LinearGradient>

            <View style={styles.searchWrapper}>
                <View style={styles.searchBox}>
                    <Ionicons name="search" size={20} color="#999" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search distributions..."
                        placeholderTextColor="#999"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <Ionicons name="close-circle" size={20} color="#999" />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            <FlatList
                data={filteredDistributions}
                renderItem={renderDistributionCard}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
                refreshControl={
                    <RefreshControl refreshing={loading} onRefresh={refreshData} colors={['#d32f2f']} />
                }
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <Ionicons name="business-outline" size={64} color="#ccc" />
                        <Text style={styles.emptyText}>No distributions found</Text>
                    </View>
                }
            />

            <Modal
                animationType="slide"
                transparent={true}
                visible={modalVisible}
                onRequestClose={() => {
                    setModalVisible(false);
                    resetForm();
                }}
                statusBarTranslucent={true}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.modalOverlay}
                >
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>
                                {isEditing ? 'Edit Distribution' : 'Add New Distribution'}
                            </Text>
                            <TouchableOpacity onPress={() => {
                                setModalVisible(false);
                                resetForm();
                            }}>
                                <Ionicons name="close" size={24} color="#666" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView>
                            <View style={styles.formContent}>
                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Distribution Name *</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="e.g. ABC Company"
                                        value={name}
                                        onChangeText={setName}
                                    />
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Code *</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="e.g. ABC-001"
                                        value={code}
                                        onChangeText={setCode}
                                        autoCapitalize="characters"
                                    />
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Description</Text>
                                    <TextInput
                                        style={[styles.input, styles.textArea]}
                                        placeholder="Optional description..."
                                        value={description}
                                        onChangeText={setDescription}
                                        multiline
                                        numberOfLines={3}
                                    />
                                </View>

                                <TouchableOpacity
                                    style={[styles.submitBtn, isSubmitting && styles.disabledBtn]}
                                    onPress={handleSubmit}
                                    disabled={isSubmitting}
                                >
                                    <Text style={styles.submitBtnText}>
                                        {isSubmitting ? 'Saving...' : (isEditing ? 'Update Distribution' : 'Create Distribution')}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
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
    headerAddBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    searchWrapper: {
        padding: 16,
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 12,
        paddingHorizontal: 16,
        height: 48,
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    searchInput: {
        flex: 1,
        marginLeft: 12,
        fontSize: 15,
        color: '#333',
    },
    listContent: {
        padding: 16,
        paddingTop: 0,
        paddingBottom: 80,
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
        overflow: 'hidden',
    },
    cardContent: {
        padding: 16,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#d32f2f',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    headerInfo: {
        flex: 1,
    },
    nameRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1a1a2e',
        flex: 1,
        marginRight: 8,
    },
    code: {
        fontSize: 14,
        color: '#666',
        fontWeight: '500',
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusText: {
        fontSize: 12,
        fontWeight: '600',
    },
    description: {
        fontSize: 14,
        color: '#666',
        marginTop: 12,
        lineHeight: 20,
    },
    divider: {
        height: 1,
        backgroundColor: '#f0f0f0',
        marginVertical: 16,
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginBottom: 16,
    },
    statItem: {
        alignItems: 'center',
        flex: 1,
    },
    statDivider: {
        width: 1,
        backgroundColor: '#f0f0f0',
    },
    statValue: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1a1a2e',
        marginTop: 4,
    },
    statLabel: {
        fontSize: 12,
        color: '#666',
        marginTop: 2,
    },
    actionsRow: {
        flexDirection: 'row',
        gap: 12,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f5f7fa',
        paddingVertical: 10,
        borderRadius: 10,
        gap: 8,
    },
    toggleBtn: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#eee',
    },
    actionBtnText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#1a73e8',
    },
    deleteBtn: {
        backgroundColor: '#ffebee',
        maxWidth: 50,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
    },
    emptyText: {
        fontSize: 16,
        color: '#999',
        marginTop: 16,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: '80%',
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
        fontSize: 20,
        fontWeight: '700',
        color: '#1a1a2e',
    },
    formContent: {
        padding: 20,
    },
    inputGroup: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#1a1a2e',
        marginBottom: 8,
    },
    input: {
        borderWidth: 1,
        borderColor: '#e0e0e0',
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 16,
        color: '#1a1a2e',
    },
    textArea: {
        height: 100,
        textAlignVertical: 'top',
    },
    submitBtn: {
        backgroundColor: '#d32f2f',
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        marginTop: 20,
        marginBottom: 20,
    },
    disabledBtn: {
        opacity: 0.7,
    },
    submitBtnText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
});
