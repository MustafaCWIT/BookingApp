import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, FlatList, Pressable, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDistributions } from '../contexts/DistributionsContext';
import { Distribution } from '../lib/supabase';

interface DistributionSelectorProps {
    visible: boolean;
    onClose: () => void;
    distributions?: Distribution[];
    onSelect?: (distribution: Distribution) => void;
    selectedDistributionId?: string;
    title?: string;
    subtext?: string;
}

export const DistributionSelector: React.FC<DistributionSelectorProps> = ({
    visible,
    onClose,
    distributions: propsDistributions,
    onSelect,
    selectedDistributionId,
    title = 'Select Distribution',
    subtext = 'Choose a distribution to continue'
}) => {
    const {
        distributions: contextDistributions,
        selectedDistribution: contextSelectedDist,
        selectDistribution: contextSelectDist,
        selectedDate,
        setSelectedDate
    } = useDistributions();

    const insets = useSafeAreaInsets();
    const [showDatePicker, setShowDatePicker] = useState(false);

    const isPropDriven = propsDistributions !== undefined || onSelect !== undefined;

    const finalDistributions = propsDistributions || contextDistributions;
    const finalSelectedId = isPropDriven ? selectedDistributionId : (selectedDistributionId || contextSelectedDist?.id);

    const handleSelectDistribution = (distribution: Distribution) => {
        if (onSelect) {
            onSelect(distribution);
        } else {
            contextSelectDist(distribution);
            onClose();
        }
    };

    const onDateChange = (event: any, selected?: Date) => {
        setShowDatePicker(false);
        if (selected) {
            setSelectedDate(selected);
        }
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
                                <Text style={styles.modalTitle}>{title}</Text>
                                <Text style={styles.modalSubtext}>{subtext}</Text>
                            </View>
                            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                                <Ionicons name="close" size={24} color="#666" />
                            </TouchableOpacity>
                        </View>

                        {/* Date Selector */}
                        {!isPropDriven && (
                            <View style={styles.dateSelectorContainer}>
                                <Text style={styles.dateSectionTitle}>Order Date</Text>
                                <TouchableOpacity
                                    style={styles.dateButton}
                                    onPress={() => setShowDatePicker(true)}
                                >
                                    <Ionicons name="calendar" size={20} color="#1a73e8" />
                                    <Text style={styles.dateButtonText}>
                                        {selectedDate.toLocaleDateString('en-GB', {
                                            day: 'numeric',
                                            month: 'long',
                                            year: 'numeric'
                                        })}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {showDatePicker && (
                            <DateTimePicker
                                value={selectedDate}
                                mode="date"
                                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                onChange={onDateChange}
                            />
                        )}

                        <FlatList
                            data={finalDistributions}
                            keyExtractor={(item) => item.id}
                            contentContainerStyle={[
                                styles.distributionList,
                                { paddingBottom: insets.bottom + 20 }
                            ]}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={[
                                        styles.distributionItem,
                                        finalSelectedId === item.id && styles.selectedItem,
                                    ]}
                                    onPress={() => handleSelectDistribution(item)}
                                >
                                    <View style={styles.distributionIconBox}>
                                        <Ionicons
                                            name="business"
                                            size={22}
                                            color={finalSelectedId === item.id ? '#1a73e8' : '#666'}
                                        />
                                    </View>
                                    <View style={styles.distributionInfo}>
                                        <Text style={[
                                            styles.distributionName,
                                            finalSelectedId === item.id && styles.selectedDistributionName
                                        ]}>
                                            {item.name}
                                        </Text>
                                        {item.description && (
                                            <Text style={styles.distributionDescription}>{item.description}</Text>
                                        )}
                                    </View>
                                    {finalSelectedId === item.id && (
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

export const DistributionBadge: React.FC<{ onPress: () => void; hideArrow?: boolean }> = ({ onPress, hideArrow }) => {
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
            {!hideArrow && <Ionicons name="chevron-down" size={18} color="#fff" style={styles.dropdownIcon} />}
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
    dateSelectorContainer: {
        paddingHorizontal: 20,
        paddingVertical: 16,
        backgroundColor: '#f8f9fc',
        marginHorizontal: 16,
        marginTop: 16,
        marginBottom: 10,
        borderRadius: 12,
    },
    dateSectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#1a1a1a',
        marginBottom: 10,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    dateButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#e8ecf4',
    },
    dateButtonText: {
        fontSize: 15,
        color: '#1a1a2e',
        fontWeight: '600',
        marginLeft: 10,
    },
});
