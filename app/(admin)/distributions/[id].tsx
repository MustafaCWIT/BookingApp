import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    FlatList,
    StatusBar,
    Alert,
    ActivityIndicator,
    Modal,
    TextInput,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdmin, DistributionUser, AdminSalesman, AdminStore } from '../../../contexts/AdminContext';

export default function DistributionDetailsScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const {
        distributions,
        getDistributionUsers,
        salesmen,
        stores,
        assignUserToDistribution,
        removeUserFromDistribution,
        setUserDefaultDistribution,
        assignStoreToDistribution,
        removeStoreFromDistribution: removeStore
    } = useAdmin();

    const [activeTab, setActiveTab] = useState<'users' | 'stores'>('users');
    const [distribution, setDistribution] = useState<any>(null);
    const [users, setUsers] = useState<DistributionUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [modalVisible, setModalVisible] = useState(false);
    const [searchQuery, setSearchQuery] = useState(''); // Search in modal
    const [assignedSearchQuery, setAssignedSearchQuery] = useState(''); // Search in list
    const [addingUserId, setAddingUserId] = useState<string | null>(null);
    const [addingStoreId, setAddingStoreId] = useState<string | null>(null);

    useEffect(() => {
        if (id && distributions.length > 0) {
            const dist = distributions.find(d => d.id === id);
            setDistribution(dist);
        }
        fetchUsers();
    }, [id, distributions]);

    const fetchUsers = async () => {
        if (!id) return;
        try {
            const data = await getDistributionUsers(id as string);
            setUsers(data);
        } catch (error) {

            Alert.alert('Error', 'Failed to load users');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleAssignUser = async (userId: string) => {
        if (!id) return;
        setAddingUserId(userId);
        try {
            await assignUserToDistribution(userId, id as string);
            Alert.alert('Success', 'User assigned successfully');
            setModalVisible(false);
            setSearchQuery('');
            fetchUsers();
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to assign user');
        } finally {
            setAddingUserId(null);
        }
    };

    const handleAssignStore = async (storeId: string) => {
        if (!id) return;
        setAddingStoreId(storeId);
        try {
            await assignStoreToDistribution(storeId, id as string);
            Alert.alert('Success', 'Store assigned successfully');
            setModalVisible(false);
            setSearchQuery('');
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to assign store');
        } finally {
            setAddingStoreId(null);
        }
    };

    const handleRemoveStore = (store: AdminStore) => {
        Alert.alert(
            'Delete Store',
            `Are you sure you want to permanently delete ${store.name}? This will remove it from the system entirely.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await removeStore(store.id);
                            // Store list will update automatically via context
                        } catch (error) {
                            Alert.alert('Error', 'Failed to remove store');
                        }
                    }
                }
            ]
        );
    };

    const handleRemoveUser = (user: DistributionUser) => {
        Alert.alert(
            'Remove User',
            `Are you sure you want to remove ${user.userName} from this distribution?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await removeUserFromDistribution(user.id);
                            fetchUsers();
                        } catch (error) {
                            Alert.alert('Error', 'Failed to remove user');
                        }
                    }
                }
            ]
        );
    };

    const handleSetDefault = (user: DistributionUser) => {
        if (user.isDefault) return;

        Alert.alert(
            'Set Default',
            `Make this the default distribution for ${user.userName}?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Confirm',
                    onPress: async () => {
                        try {
                            await setUserDefaultDistribution(user.id, user.userId);
                            fetchUsers();
                        } catch (error) {
                            Alert.alert('Error', 'Failed to update default distribution');
                        }
                    }
                }
            ]
        );
    };

    const filteredSalesmen = salesmen.filter(s => {
        const isAssigned = users.some(u => u.userId === s.id);
        if (isAssigned) return false;
        if (!searchQuery.trim()) return true;
        const query = searchQuery.trim().toLowerCase();
        return (
            s.salesmanName.toLowerCase().includes(query) ||
            s.salesmanId.toLowerCase().includes(query)
        );
    });

    const filteredAvailableStores = stores.filter(s => {
        if (s.distributionId === id) return false;
        if (!searchQuery.trim()) return true;
        const query = searchQuery.trim().toLowerCase();
        return (
            s.name.toLowerCase().includes(query) ||
            s.address.toLowerCase().includes(query)
        );
    });

    const filteredAssignedUsers = users.filter(user => {
        if (!assignedSearchQuery.trim()) return true;
        const query = assignedSearchQuery.trim().toLowerCase();
        return (
            user.userName.toLowerCase().includes(query) ||
            (user.email && user.email.toLowerCase().includes(query))
        );
    });

    const assignedStores = stores.filter(s => s.distributionId === id);
    const filteredAssignedStores = assignedStores.filter(store => {
        if (!assignedSearchQuery.trim()) return true;
        const query = assignedSearchQuery.trim().toLowerCase();
        return (
            store.name.toLowerCase().includes(query) ||
            store.address.toLowerCase().includes(query)
        );
    });

    if (!distribution && !loading) {
        return (
            <View style={styles.container}>
                <View style={styles.errorContainer}>
                    <Text style={styles.errorText}>Distribution not found</Text>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Text style={styles.backButtonText}>Go Back</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    const renderUserItem = ({ item }: { item: DistributionUser }) => (
        <View style={styles.userCard}>
            <View style={styles.userInfo}>
                <View style={[styles.avatar, { backgroundColor: '#e3f2fd' }]}>
                    <Text style={[styles.avatarText, { color: '#1565c0' }]}>{item.userName.charAt(0)}</Text>
                </View>
                <View>
                    <Text style={styles.userName}>{item.userName}</Text>
                    <Text style={styles.userEmail}>{item.email || 'No email'}</Text>
                    {item.isDefault && (
                        <View style={styles.defaultBadge}>
                            <Text style={styles.defaultText}>Default</Text>
                        </View>
                    )}
                </View>
            </View>

            <View style={styles.userActions}>
                {!item.isDefault && (
                    <TouchableOpacity
                        style={styles.iconBtn}
                        onPress={() => handleSetDefault(item)}
                    >
                        <Ionicons name="star-outline" size={20} color="#ff9800" />
                    </TouchableOpacity>
                )}
                <TouchableOpacity
                    style={[styles.iconBtn, styles.removeBtn]}
                    onPress={() => handleRemoveUser(item)}
                >
                    <Ionicons name="trash-outline" size={20} color="#f44336" />
                </TouchableOpacity>
            </View>
        </View>
    );

    const renderStoreItem = ({ item }: { item: AdminStore }) => (
        <View style={styles.userCard}>
            <View style={styles.userInfo}>
                <View style={[styles.avatar, { backgroundColor: '#f3e5f5' }]}>
                    <Text style={[styles.avatarText, { color: '#7b1fa2' }]}>{item.name.charAt(0)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.userName} numberOfLines={1}>{item.name}</Text>
                    <Text style={styles.userEmail} numberOfLines={1}>{item.address}</Text>
                </View>
            </View>

            <View style={styles.userActions}>
                <TouchableOpacity
                    style={[styles.iconBtn, styles.removeBtn]}
                    onPress={() => handleRemoveStore(item)}
                >
                    <Ionicons name="trash-outline" size={20} color="#f44336" />
                </TouchableOpacity>
            </View>
        </View>
    );

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#d32f2f" translucent={false} />

            <LinearGradient colors={['#d32f2f', '#b71c1c']} style={[styles.header, { paddingTop: insets.top }]}>
                <View style={styles.headerRow}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.headerBackBtn}>
                        <Ionicons name="arrow-back" size={24} color="#fff" />
                    </TouchableOpacity>
                    <View style={styles.headerContent}>
                        <Text style={styles.headerTitle}>{distribution?.name || 'Loading...'}</Text>
                        <Text style={styles.headerSubtitle}>Management</Text>
                    </View>
                    <TouchableOpacity
                        style={styles.headerAddBtn}
                        onPress={() => {
                            setSearchQuery('');
                            setModalVisible(true);
                        }}
                    >
                        <Ionicons name={activeTab === 'users' ? "person-add" : "add-circle"} size={22} color="#fff" />
                    </TouchableOpacity>
                </View>

                {/* Tab Switcher */}
                <View style={styles.tabContainer}>
                    <TouchableOpacity
                        style={[styles.tab, activeTab === 'users' && styles.activeTab]}
                        onPress={() => {
                            setActiveTab('users');
                            setAssignedSearchQuery('');
                        }}
                    >
                        <Ionicons name="people" size={18} color={activeTab === 'users' ? '#fff' : 'rgba(255,255,255,0.6)'} />
                        <Text style={[styles.tabText, activeTab === 'users' && styles.activeTabText]}>Users</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, activeTab === 'stores' && styles.activeTab]}
                        onPress={() => {
                            setActiveTab('stores');
                            setAssignedSearchQuery('');
                        }}
                    >
                        <Ionicons name="storefront" size={18} color={activeTab === 'stores' ? '#fff' : 'rgba(255,255,255,0.6)'} />
                        <Text style={[styles.tabText, activeTab === 'stores' && styles.activeTabText]}>Stores</Text>
                    </TouchableOpacity>
                </View>
            </LinearGradient>

            {/* Assigned Search */}
            <View style={styles.assignedSearchWrapper}>
                <View style={styles.assignedSearchBox}>
                    <Ionicons name="search" size={18} color="#999" />
                    <TextInput
                        style={styles.assignedSearchInput}
                        placeholder={activeTab === 'users' ? "Search assigned users..." : "Search assigned stores..."}
                        placeholderTextColor="#999"
                        value={assignedSearchQuery}
                        onChangeText={setAssignedSearchQuery}
                        autoCapitalize="none"
                    />
                    {assignedSearchQuery.trim().length > 0 && (
                        <TouchableOpacity onPress={() => setAssignedSearchQuery('')}>
                            <Ionicons name="close-circle" size={18} color="#999" />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#d32f2f" />
                </View>
            ) : (
                <FlatList
                    data={(activeTab === 'users' ? filteredAssignedUsers : filteredAssignedStores) as any[]}
                    renderItem={activeTab === 'users' ? (renderUserItem as any) : (renderStoreItem as any)}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.listContent}
                    refreshing={refreshing}
                    onRefresh={() => {
                        setRefreshing(true);
                        fetchUsers();
                    }}
                    ListHeaderComponent={
                        <View style={styles.listHeader}>
                            <Text style={styles.sectionTitle}>
                                {activeTab === 'users'
                                    ? `Assigned Users (${filteredAssignedUsers.length})`
                                    : `Assigned Stores (${filteredAssignedStores.length})`}
                            </Text>
                        </View>
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <Ionicons
                                name={activeTab === 'users' ? "people-outline" : "storefront-outline"}
                                size={64}
                                color="#ccc"
                            />
                            <Text style={styles.emptyText}>No {activeTab} found</Text>
                            {!assignedSearchQuery && (
                                <TouchableOpacity
                                    style={styles.addFirstBtn}
                                    onPress={() => setModalVisible(true)}
                                >
                                    <Text style={styles.addFirstBtnText}>
                                        {activeTab === 'users' ? 'Assign Users' : 'Assign Stores'}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    }
                />
            )}

            <Modal
                animationType="slide"
                transparent={true}
                visible={modalVisible}
                onRequestClose={() => setModalVisible(false)}
                statusBarTranslucent={true}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>
                                {activeTab === 'users' ? 'Assign User' : 'Assign Store'}
                            </Text>
                            <TouchableOpacity onPress={() => setModalVisible(false)}>
                                <Ionicons name="close" size={24} color="#666" />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.searchBox}>
                            <Ionicons name="search" size={20} color="#999" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder={activeTab === 'users' ? "Search salesmen..." : "Search stores..."}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                            />
                        </View>

                        <FlatList
                            data={activeTab === 'users' ? (filteredSalesmen as any) : (filteredAvailableStores as any)}
                            keyExtractor={item => item.id}
                            contentContainerStyle={styles.modalList}
                            renderItem={({ item }: { item: any }) => (
                                <TouchableOpacity
                                    style={styles.salesmanItem}
                                    onPress={() => activeTab === 'users' ? handleAssignUser(item.id) : handleAssignStore(item.id)}
                                    disabled={activeTab === 'users' ? (addingUserId === item.id) : (addingStoreId === item.id)}
                                >
                                    <View style={styles.salesmanInfo}>
                                        <View style={[
                                            styles.avatarSmall,
                                            { backgroundColor: activeTab === 'users' ? '#eeeeee' : '#f3e5f5' }
                                        ]}>
                                            <Text style={[
                                                styles.avatarTextSmall,
                                                { color: activeTab === 'users' ? '#666' : '#7b1fa2' }
                                            ]}>
                                                {(activeTab === 'users' ? item.salesmanName : item.name).charAt(0)}
                                            </Text>
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.salesmanName} numberOfLines={1}>
                                                {activeTab === 'users' ? item.salesmanName : item.name}
                                            </Text>
                                            <Text style={styles.salesmanId} numberOfLines={1}>
                                                {activeTab === 'users' ? `ID: ${item.salesmanId}` : item.address}
                                            </Text>
                                        </View>
                                    </View>
                                    {(activeTab === 'users' ? addingUserId === item.id : addingStoreId === item.id) ? (
                                        <ActivityIndicator size="small" color="#d32f2f" />
                                    ) : (
                                        <Ionicons name="add-circle-outline" size={24} color="#d32f2f" />
                                    )}
                                </TouchableOpacity>
                            )}
                            ListEmptyComponent={
                                <View style={styles.emptyModal}>
                                    <Text style={styles.emptyText}>No available {activeTab} found</Text>
                                </View>
                            }
                        />
                    </View>
                </View>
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
        paddingHorizontal: 16,
        paddingBottom: 20,
        paddingTop: 10,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 10,
        gap: 12,
    },
    headerBackBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerContent: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#fff',
    },
    headerSubtitle: {
        fontSize: 13,
        color: 'rgba(255,255,255,0.8)',
    },
    tabContainer: {
        flexDirection: 'row',
        marginTop: 20,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderRadius: 12,
        padding: 4,
    },
    tab: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderRadius: 10,
        gap: 8,
    },
    activeTab: {
        backgroundColor: '#fff',
    },
    tabText: {
        fontSize: 14,
        fontWeight: '600',
        color: 'rgba(255,255,255,0.7)',
    },
    activeTabText: {
        color: '#d32f2f',
    },
    assignedSearchWrapper: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 4,
    },
    assignedSearchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 12,
        paddingHorizontal: 14,
        height: 44,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
        gap: 10,
    },
    assignedSearchInput: {
        flex: 1,
        fontSize: 14,
        color: '#1a1a2e',
    },
    headerAddBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        padding: 16,
    },
    listHeader: {
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#333',
    },
    userCard: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
    },
    userInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#e3f2fd',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    avatarText: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1565c0',
    },
    userName: {
        fontSize: 15,
        fontWeight: '600',
        color: '#333',
    },
    userEmail: {
        fontSize: 12,
        color: '#666',
    },
    defaultBadge: {
        backgroundColor: '#fff3e0',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        alignSelf: 'flex-start',
        marginTop: 4,
    },
    defaultText: {
        fontSize: 10,
        fontWeight: '600',
        color: '#ef6c00',
    },
    userActions: {
        flexDirection: 'row',
        gap: 8,
    },
    iconBtn: {
        padding: 8,
    },
    removeBtn: {
        backgroundColor: '#ffebee',
        borderRadius: 8,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
    },
    emptyText: {
        fontSize: 15,
        color: '#999',
        marginBottom: 16,
    },
    addFirstBtn: {
        backgroundColor: '#d32f2f',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
    },
    addFirstBtnText: {
        color: '#fff',
        fontWeight: '600',
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    errorText: {
        fontSize: 16,
        color: '#666',
        marginBottom: 16,
    },
    backButton: {
        backgroundColor: '#d32f2f',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
    },
    backButtonText: {
        color: '#fff',
        fontWeight: '600',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        height: '70%',
        width: '100%',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '700',
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f5f5f5',
        margin: 16,
        paddingHorizontal: 12,
        height: 44,
        borderRadius: 8,
    },
    searchInput: {
        flex: 1,
        marginLeft: 8,
        fontSize: 15,
    },
    modalList: {
        paddingHorizontal: 16,
    },
    salesmanItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    salesmanInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: 12,
    },
    avatarSmall: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#eeeeee',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    avatarTextSmall: {
        fontSize: 14,
        fontWeight: '600',
        color: '#666',
    },
    salesmanName: {
        fontSize: 14,
        fontWeight: '600',
        color: '#333',
    },
    salesmanId: {
        fontSize: 12,
        color: '#666',
    },
    emptyModal: {
        padding: 20,
        alignItems: 'center',
    },
});
