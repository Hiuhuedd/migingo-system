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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getIssuances } from '../services/api';

export default function StockScreen({ route, navigation }) {
    const { vehicleId, vehicleName } = route?.params || {};
    const [issuances, setIssuances] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [stats, setStats] = useState({
        totalStock: 0,
        totalSales: 0,
        totalAmount: 0,
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            let vId = vehicleId;
            if (!vId) {
                const userData = await AsyncStorage.getItem('userData');
                if (userData) {
                    const user = JSON.parse(userData);
                    vId = user.assignedVehicleId;
                }
            }

            if (!vId) {
                Alert.alert('Error', 'No vehicle assigned');
                navigation.replace('Login');
                return;
            }

            const response = await getIssuances(vId);
            const issuancesData = response.data || [];
            setIssuances(issuancesData);

            // Calculate stats
            let totalStock = 0;
            let totalSales = 0;
            let totalAmount = 0;

            issuancesData.forEach(issuance => {
                issuance.items.forEach(item => {
                    item.layers.forEach(layer => {
                        const price = layer.sellingPrice || 0;
                        const qty = layer.quantity;
                        const lineTotal = price * qty;

                        totalStock += qty;

                        if (layer.collected) {
                            totalSales += qty;
                            totalAmount += lineTotal;
                        }
                    });
                });
            });

            setStats({
                totalStock,
                totalSales,
                totalAmount,
            });
        } catch (error) {
            console.error('Error loading data:', error);
            Alert.alert('Error', 'Failed to load stock data');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        loadData();
    };

    const handleLogout = async () => {
        Alert.alert(
            'Logout',
            'Are you sure you want to logout?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Logout',
                    style: 'destructive',
                    onPress: async () => {
                        await AsyncStorage.clear();
                        navigation.replace('Login');
                    }
                }
            ]
        );
    };

    const renderStockItem = ({ item: issuance }) => {
        const itemCount = issuance.items.reduce((sum, item) => sum + item.layers.length, 0);
        const collectedCount = issuance.items.reduce(
            (sum, item) => sum + item.layers.filter(l => l.collected).length,
            0
        );

        return (
            <TouchableOpacity
                style={styles.stockCard}
                onPress={() => navigation.navigate('IssuanceConfirmation', { vehicleId })}
            >
                <View style={styles.stockHeader}>
                    <Text style={styles.stockDate}>
                        {new Date(issuance.issuedAt).toLocaleDateString()}
                    </Text>
                    <View style={[
                        styles.statusBadge,
                        issuance.status === 'collected' ? styles.statusCollected : styles.statusPending
                    ]}>
                        <Text style={styles.statusText}>{issuance.status.toUpperCase()}</Text>
                    </View>
                </View>
                <View style={styles.stockDetails}>
                    <Text style={styles.stockLabel}>Items: {itemCount}</Text>
                    <Text style={styles.stockLabel}>Collected: {collectedCount}/{itemCount}</Text>
                </View>
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#0ea5e9" />
                <Text style={styles.loadingText}>Loading stock...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>My Stock</Text>
                    <Text style={styles.headerSubtitle}>{vehicleName || 'Vehicle'}</Text>
                </View>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                    <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
            </View>

            {/* Stats Cards */}
            <View style={styles.statsContainer}>
                <View style={[styles.statCard, { backgroundColor: '#dbeafe' }]}>
                    <Text style={styles.statLabel}>Total Stock</Text>
                    <Text style={[styles.statValue, { color: '#1e40af' }]}>{stats.totalStock}</Text>
                    <Text style={styles.statUnit}>items</Text>
                </View>

                <View style={[styles.statCard, { backgroundColor: '#d1fae5' }]}>
                    <Text style={styles.statLabel}>Sales Made</Text>
                    <Text style={[styles.statValue, { color: '#065f46' }]}>{stats.totalSales}</Text>
                    <Text style={styles.statUnit}>items</Text>
                </View>

                <View style={[styles.statCard, { backgroundColor: '#fef3c7' }]}>
                    <Text style={styles.statLabel}>Sales Amount</Text>
                    <Text style={[styles.statValue, { color: '#92400e' }]}>
                        {(stats.totalAmount / 1000).toFixed(1)}k
                    </Text>
                    <Text style={styles.statUnit}>KSh</Text>
                </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionButtons}>
                <TouchableOpacity
                    style={[styles.actionButton, styles.primaryButton]}
                    onPress={() => navigation.navigate('Sales', { vehicleId })}
                >
                    <Text style={styles.primaryButtonText}>+ Record Sale</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.actionButton, styles.secondaryButton]}
                    onPress={() => navigation.navigate('SalesDashboard', { vehicleId })}
                >
                    <Text style={styles.secondaryButtonText}>Sales</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.actionButton, styles.secondaryButton]}
                    onPress={() => navigation.navigate('IssuanceConfirmation', { vehicleId })}
                >
                    <Text style={styles.secondaryButtonText}>View Issuances</Text>
                </TouchableOpacity>
            </View>

            {/* Stock List */}
            <View style={styles.listHeader}>
                <Text style={styles.listTitle}>Recent Issuances</Text>
            </View>

            <FlatList
                data={issuances.slice(0, 5)}
                keyExtractor={(item) => item.id}
                renderItem={renderStockItem}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0ea5e9']} />
                }
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Text style={styles.emptyIcon}>📦</Text>
                        <Text style={styles.emptyText}>No stock issuances</Text>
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
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    headerSubtitle: {
        fontSize: 14,
        color: '#64748b',
        marginTop: 2,
    },
    logoutButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: '#f1f5f9',
    },
    logoutText: {
        fontSize: 14,
        color: '#64748b',
        fontWeight: '600',
    },
    statsContainer: {
        flexDirection: 'row',
        padding: 16,
        gap: 12,
    },
    statCard: {
        flex: 1,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    statLabel: {
        fontSize: 11,
        color: '#64748b',
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    statValue: {
        fontSize: 32,
        fontWeight: 'bold',
        marginTop: 8,
    },
    statUnit: {
        fontSize: 12,
        color: '#64748b',
        marginTop: 4,
    },
    actionButtons: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        gap: 12,
        marginBottom: 16,
    },
    actionButton: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    primaryButton: {
        backgroundColor: '#0ea5e9',
    },
    secondaryButton: {
        backgroundColor: '#fff',
        borderWidth: 2,
        borderColor: '#e2e8f0',
    },
    primaryButtonText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#fff',
    },
    secondaryButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#64748b',
    },
    listHeader: {
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    listTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    stockCard: {
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    stockHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    stockDate: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    statusBadge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
    },
    statusPending: {
        backgroundColor: '#fef3c7',
    },
    statusCollected: {
        backgroundColor: '#d1fae5',
    },
    statusText: {
        fontSize: 10,
        fontWeight: 'bold',
        letterSpacing: 0.5,
    },
    stockDetails: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    stockLabel: {
        fontSize: 14,
        color: '#64748b',
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 32,
    },
    emptyIcon: {
        fontSize: 48,
        marginBottom: 12,
    },
    emptyText: {
        fontSize: 16,
        color: '#64748b',
    },
});
