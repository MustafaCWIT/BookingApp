import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, FlatList, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDistributions } from '../contexts/DistributionsContext';
import { Distribution } from '../lib/supabase';

interface DistributionSelectorProps {
    visible: boolean;
    onClose: () => void;
}

export const DistributionSelector: React.FC<DistributionSelectorProps> = ({ visible, onClose }) => {
    const { distributions, selectedDistribution, selectDistribution } = useDistributions();
    const insets = useSafeAreaInsets();

    const handleSelectDistribution = (distribution: Distribution) => {
        selectDistribution(distribution);
        onClose();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
            statusBarTranslucent={true}
        >
            <View style={styles.modalOverlay}>
                <Pressable style={styles.modalBackdrop} onPress={onClose} />
                <View style={styles.modalContainerWrapper}>
                    <View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <View>
                                <Text style={styles.modalTitle}>Select Distribution</Text>
                                <Text style={styles.modalSubtext}>Choose a distribution to filter products</Text>
                            </View>
                            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                                <Ionicons name="close" size={24} color="#666" />
                            </TouchableOpacity>
                        </View>

                        <FlatList
                            data={distributions}
                            keyExtractor={(item) => item.id}
                            contentContainerStyle={[
                                styles.distributionList,
                                { paddingBottom: insets.bottom + 20 }
                            ]}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={[
                                        styles.distributionItem,
                                        selectedDistribution?.id === item.id && styles.selectedItem,
                                    ]}
                                    onPress={() => handleSelectDistribution(item)}
                                >
                                    <View style={styles.distributionIconBox}>
                                        <Ionicons
                                            name="business"
                                            size={22}
                                            color={selectedDistribution?.id === item.id ? '#1a73e8' : '#666'}
                                        />
                                    </View>
                                    <View style={styles.distributionInfo}>
                                        <Text style={[
                                            styles.distributionName,
                                            selectedDistribution?.id === item.id && styles.selectedDistributionName
                                        ]}>
                                            {item.name}
                                        </Text>
                                        {item.description && (
                                            <Text style={styles.distributionDescription}>{item.description}</Text>
                                        )}
                                    </View>
                                    {selectedDistribution?.id === item.id && (
                                        <Ionicons name="checkmark-circle" size={24} color="#1a73e8" />
                                    )}
                                </TouchableOpacity>
                            )}
                            ListEmptyComponent={
                                <View style={styles.emptyContainer}>
                                    <Ionicons name="business-outline" size={64} color="#ccc" />
                                    <Text style={styles.emptyText}>No distributions available</Text>
                                </View>
                            }
                        />
                    </View>
                </View>
            </View>
        </Modal>
    );
};

export const DistributionBadge: React.FC<{ onPress: () => void }> = ({ onPress }) => {
    const { selectedDistribution, loading } = useDistributions();

    if (loading || !selectedDistribution) {
        return null;
    }

    return (
        <TouchableOpacity style={styles.badge} onPress={onPress}>
            <View style={styles.badgeContent}>
                <Ionicons name="business" size={16} color="#fff" />
                <Text style={styles.badgeLabel}>Distribution:</Text>
                <Text style={styles.badgeText}>{selectedDistribution.name}</Text>
            </View>
            <Ionicons name="chevron-down" size={18} color="#fff" style={styles.dropdownIcon} />
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'flex-end',
    },
    modalBackdrop: {
        ...StyleSheet.absoluteFillObject,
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
    modalContainer: {
        backgroundColor: '#fff',
        flex: 1,
        paddingTop: 20,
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
        color: '#1a1a1a',
    },
    modalSubtext: {
        fontSize: 13,
        color: '#666',
        marginTop: 2,
    },
    closeButton: {
        padding: 5,
    },
    distributionList: {
        padding: 16,
    },
    distributionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        marginBottom: 12,
        backgroundColor: '#f8f9fc',
        borderWidth: 1.5,
        borderColor: 'transparent',
    },
    selectedItem: {
        backgroundColor: '#e3f2fd',
        borderColor: '#1a73e8',
    },
    distributionIconBox: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: '#fff',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    distributionInfo: {
        flex: 1,
    },
    distributionName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1a1a1a',
    },
    selectedDistributionName: {
        color: '#1a73e8',
    },
    distributionDescription: {
        fontSize: 13,
        color: '#666',
        marginTop: 2,
    },
    emptyContainer: {
        paddingVertical: 60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyText: {
        fontSize: 16,
        color: '#999',
        marginTop: 12,
    },
    badge: {
        backgroundColor: 'transparent',
        borderRadius: 20,
        borderWidth: 2,
        borderColor: '#fff',
        paddingVertical: 8,
        paddingHorizontal: 16,
        marginVertical: 8,
        marginHorizontal: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    badgeContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flex: 1,
    },
    badgeLabel: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },
    badgeText: {
        color: '#fff',
        fontSize: 13,
        fontWeight: '600',
    },
    dropdownIcon: {
        marginLeft: 8,
    },
});
