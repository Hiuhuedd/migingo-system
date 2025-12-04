import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    FlatList,
    StyleSheet,
    ActivityIndicator,
    RefreshControl,
    TouchableOpacity,
    Alert,
} from 'react-native';
import { getIssuances, collectLayer } from '../services/api';

export default function IssuanceConfirmationScreen({ route, navigation }) {
    const { vehicleId } = route?.params || {};
    const [issuances, setIssuances] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [collectingItems, setCollectingItems] = useState(new Set());

    useEffect(() => {
        if (vehicleId) {
            loadIssuances();
        }
    }, [vehicleId]);

    const loadIssuances = async () => {
        try {
            const response = await getIssuances(vehicleId);
            setIssuances(response.data || []);
        } catch (error) {
            console.error('Error fetching issuances:', error);
            Alert.alert('Error', 'Failed to load issuances');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        loadIssuances();
    };

    const handleCollectLayer = async (issuanceId, itemIndex, layerIndex) => {
        const key = `${issuanceId}-${itemIndex}-${layerIndex}`;

        if (collectingItems.has(key)) return;

        Alert.alert(
            'Confirm Collection',
            'Mark this item as collected?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Confirm',
                    onPress: async () => {
                        setCollectingItems(prev => new Set([...prev, key]));
                        try {
                            await collectLayer(issuanceId, itemIndex, layerIndex);
                            await loadIssuances();
                            Alert.alert('Success', 'Item marked as collected');
                        } catch (error) {
                            console.error('Error collecting layer:', error);
                            Alert.alert('Error', error.response?.data?.error || 'Failed to mark as collected');
                        } finally {
                            setCollectingItems(prev => {
                                const newSet = new Set(prev);
                                newSet.delete(key);
                                return newSet;
                            });
                        }
                    }
                }
            ]
        );
    };

    const renderIssuance = ({ item: issuance }) => {
        let issuanceTotal = 0;
        const allCollected = issuance.items.every(item =>
            item.layers.every(layer => layer.collected)
        );

        return (
            <View style={styles.receiptCard}>
                <View style={[styles.topBar, allCollected ? styles.topBarCollected : styles.topBarPending]} />

                <View style={styles.receiptHeader}>
                    <View>
                        <Text style={styles.receiptLabel}>RECEIPT</Text>
                        <Text style={styles.receiptId}>#{issuance.id.substring(0, 8)}</Text>
                    </View>
                    <View style={styles.dateContainer}>
                        <Text style={styles.dateText}>
                            {new Date(issuance.issuedAt).toLocaleDateString()}
                        </Text>
                        <Text style={styles.timeText}>
                            {new Date(issuance.issuedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                            })}
                        </Text>
                    </View>
                </View>

                <View style={styles.tableHeader}>
                    <Text style={[styles.headerText, { flex: 1 }]}>QTY</Text>
                    <Text style={[styles.headerText, { flex: 2 }]}>UNIT</Text>
                    <Text style={[styles.headerText, { flex: 4 }]}>ITEM</Text>
                    <Text style={[styles.headerText, { flex: 2, textAlign: 'right' }]}>TOTAL</Text>
                    <Text style={[styles.headerText, { flex: 1, textAlign: 'center' }]}>✓</Text>
                </View>

                <View style={styles.itemsContainer}>
                    {issuance.items.map((item, itemIdx) =>
                        item.layers.map((layer, layerIdx) => {
                            const key = `${issuance.id}-${itemIdx}-${layerIdx}`;
                            const isCollecting = collectingItems.has(key);
                            const price = layer.sellingPrice || 0;
                            const lineTotal = price * layer.quantity;
                            issuanceTotal += lineTotal;

                            return (
                                <View key={key} style={styles.itemRow}>
                                    <Text style={[styles.itemQty, { flex: 1 }]}>{layer.quantity}</Text>
                                    <Text style={[styles.itemUnit, { flex: 2 }]} numberOfLines={1}>
                                        {layer.unit}
                                    </Text>
                                    <Text style={[styles.itemName, { flex: 4 }]} numberOfLines={2}>
                                        {item.productName}
                                    </Text>
                                    <Text style={[styles.itemPrice, { flex: 2 }]}>
                                        {lineTotal > 0 ? lineTotal.toLocaleString() : '-'}
                                    </Text>
                                    <View style={[styles.statusContainer, { flex: 1 }]}>
                                        {layer.collected ? (
                                            <View style={styles.collectedIcon}>
                                                <Text style={styles.checkmark}>✓</Text>
                                            </View>
                                        ) : (
                                            <TouchableOpacity
                                                onPress={() => handleCollectLayer(issuance.id, itemIdx, layerIdx)}
                                                disabled={isCollecting}
                                                style={styles.collectButton}
                                            >
                                                {isCollecting ? (
                                                    <ActivityIndicator size="small" color="#0ea5e9" />
                                                ) : (
                                                    <View style={styles.uncollectedIcon} />
                                                )}
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </View>
                            );
                        })
                    )}
                </View>

                <View style={styles.receiptFooter}>
                    <View>
                        <Text style={styles.statusLabel}>Status</Text>
                        <Text style={[
                            styles.statusValue,
                            issuance.status === 'collected' ? styles.statusCollected : styles.statusPending
                        ]}>
                            {issuance.status.toUpperCase()}
                        </Text>
                    </View>
                    <View style={styles.totalContainer}>
                        <Text style={styles.totalLabel}>TOTAL</Text>
                        <Text style={styles.totalValue}>KSh {issuanceTotal.toLocaleString()}</Text>
                    </View>
                </View>

                <View style={styles.jaggedEdge} />
            </View>
        );
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#0ea5e9" />
                <Text style={styles.loadingText}>Loading issuances...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <FlatList
                data={issuances}
                keyExtractor={(item) => item.id}
                renderItem={renderIssuance}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0ea5e9']} />
                }
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Text style={styles.emptyIcon}>📦</Text>
                        <Text style={styles.emptyText}>No issuances found</Text>
                        <Text style={styles.emptySubtext}>Pull down to refresh</Text>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#f8f9fa',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
        color: '#64748b',
    },
    listContent: {
        padding: 16,
    },
    receiptCard: {
        backgroundColor: '#fff',
        marginBottom: 16,
        borderRadius: 0,
        overflow: 'hidden',
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    topBar: {
        height: 4,
    },
    topBarPending: {
        backgroundColor: '#f59e0b',
    },
    topBarCollected: {
        backgroundColor: '#10b981',
    },
    receiptHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        padding: 16,
        backgroundColor: '#f8fafc',
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
        borderStyle: 'dashed',
    },
    receiptLabel: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#0ea5e9',
        letterSpacing: 1,
    },
    receiptId: {
        fontSize: 10,
        color: '#94a3b8',
        marginTop: 2,
        fontFamily: 'monospace',
    },
    dateContainer: {
        alignItems: 'flex-end',
    },
    dateText: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#1e293b',
        fontFamily: 'monospace',
    },
    timeText: {
        fontSize: 10,
        color: '#64748b',
        marginTop: 2,
        fontFamily: 'monospace',
    },
    tableHeader: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        paddingVertical: 8,
        backgroundColor: '#f1f5f9',
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
    },
    headerText: {
        fontSize: 9,
        fontWeight: 'bold',
        color: '#64748b',
        letterSpacing: 1,
        fontFamily: 'monospace',
    },
    itemsContainer: {
        paddingVertical: 4,
    },
    itemRow: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        paddingVertical: 12,
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
        borderStyle: 'dashed',
    },
    itemQty: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1e293b',
        fontFamily: 'monospace',
    },
    itemUnit: {
        fontSize: 11,
        color: '#64748b',
        fontFamily: 'monospace',
    },
    itemName: {
        fontSize: 12,
        color: '#475569',
        fontWeight: '500',
    },
    itemPrice: {
        fontSize: 13,
        fontWeight: 'bold',
        color: '#1e293b',
        textAlign: 'right',
        fontFamily: 'monospace',
    },
    statusContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    collectedIcon: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#10b981',
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkmark: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    collectButton: {
        width: 24,
        height: 24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    uncollectedIcon: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: '#cbd5e1',
    },
    receiptFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        padding: 16,
        backgroundColor: '#f8fafc',
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
    },
    statusLabel: {
        fontSize: 10,
        color: '#64748b',
        marginBottom: 4,
    },
    statusValue: {
        fontSize: 12,
        fontWeight: 'bold',
        letterSpacing: 1,
        fontFamily: 'monospace',
    },
    statusPending: {
        color: '#f59e0b',
    },
    statusCollected: {
        color: '#10b981',
    },
    totalContainer: {
        alignItems: 'flex-end',
    },
    totalLabel: {
        fontSize: 10,
        color: '#64748b',
        letterSpacing: 1,
        marginBottom: 4,
    },
    totalValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1e293b',
        fontFamily: 'monospace',
    },
    jaggedEdge: {
        height: 12,
        backgroundColor: '#f1f5f9',
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 64,
    },
    emptyIcon: {
        fontSize: 48,
        marginBottom: 16,
    },
    emptyText: {
        fontSize: 16,
        color: '#64748b',
        fontWeight: '600',
    },
    emptySubtext: {
        fontSize: 14,
        color: '#94a3b8',
        marginTop: 8,
    },
});
