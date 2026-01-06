import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDistributions } from '../contexts/DistributionsContext';
import { Distribution } from '../lib/supabase';

interface DistributionSelectorProps {
    visible: boolean;
    onClose: () => void;
}

export const DistributionSelector: React.FC<DistributionSelectorProps> = ({ visible, onClose }) => {
    const { distributions, selectedDistribution, selectDistribution } = useDistributions();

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
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.header}>
                        <Text style={styles.headerTitle}>Select Distribution</Text>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <Ionicons name="close" size={24} color="#666" />
                        </TouchableOpacity>
                    </View>

                    <FlatList
                        data={distributions}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={[
                                    styles.distributionItem,
                                    selectedDistribution?.id === item.id && styles.selectedItem,
                                ]}
                                onPress={() => handleSelectDistribution(item)}
                            >
                                <View style={styles.distributionInfo}>
                                    <Text style={styles.distributionName}>{item.name}</Text>
                                    {item.description && (
                                        <Text style={styles.distributionDescription}>{item.description}</Text>
                                    )}
                                </View>
                                {selectedDistribution?.id === item.id && (
                                    <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
                                )}
                            </TouchableOpacity>
                        )}
                        ListEmptyComponent={
                            <View style={styles.emptyContainer}>
                                <Text style={styles.emptyText}>No distributions available</Text>
                            </View>
                        }
                    />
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
    modalContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '70%',
        paddingBottom: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#333',
    },
    closeButton: {
        padding: 5,
    },
    distributionItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    selectedItem: {
        backgroundColor: '#f0f8ff',
    },
    distributionInfo: {
        flex: 1,
    },
    distributionName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
        marginBottom: 4,
    },
    distributionCode: {
        fontSize: 14,
        color: '#666',
        marginBottom: 4,
    },
    distributionDescription: {
        fontSize: 12,
        color: '#999',
    },
    emptyContainer: {
        padding: 40,
        alignItems: 'center',
    },
    emptyText: {
        fontSize: 16,
        color: '#999',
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
