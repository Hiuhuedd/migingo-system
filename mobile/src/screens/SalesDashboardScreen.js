import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    FlatList
} from 'react-native';
import { getSalesStats, getSales } from '../services/api';

export default function SalesDashboardScreen({ route, navigation }) {
    const { vehicleId } = route?.params || {};
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [stats, setStats] = useState(null);
    const [recentSales, setRecentSales] = useState([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [statsRes, salesRes] = await Promise.all([
                getSalesStats({ vehicleId }),
                getSales({ vehicleId, limit: 10 })
            ]);

            setStats(statsRes.data);
            setRecentSales(salesRes.data);
        } catch (error) {
            console.error('Error loading dashboard:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        loadData();
    };

    const renderStatCard = (title, value, color, subValue) => (
        <View style={[styles.statCard, { borderLeftColor: color }]}>
            <Text style={styles.statTitle}>{title}</Text>
            <Text style={[styles.statValue, { color }]}>{value}</Text>
            {subValue && <Text style={styles.statSubValue}>{subValue}</Text>}
        </View>
    );

    const renderSaleItem = ({ item }) => (
        <View style={styles.saleItem}>
            <View style={styles.saleHeader}>
                <Text style={styles.saleId}>#{item.id.substring(0, 8)}</Text>
                <Text style={styles.saleDate}>{item.date}</Text>
            </View>
            <View style={styles.saleDetails}>
                <Text style={styles.saleItemsCount}>{item.items.length} items</Text>
                <Text style={styles.saleAmount}>KSh {item.totalAmount.toLocaleString()}</Text>
            </View>
            <View style={styles.saleFooter}>
                <Text style={[
                    styles.paymentMethod,
                    item.paymentMethod === 'mpesa' ? styles.mpesa : styles.cash
                ]}>
                    {item.paymentMethod.toUpperCase()}
                </Text>
                <Text style={styles.saleTime}>
                    {new Date(item.soldAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
            </View>
        </View>
    );

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#0ea5e9" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={styles.backButton}>← Back</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Sales Dashboard</Text>
                <View style={{ width: 60 }} />
            </View>

            <ScrollView
                style={styles.content}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {/* Stats Grid */}
                <View style={styles.statsGrid}>
                    {renderStatCard(
                        'Total Revenue',
                        `KSh ${stats?.totalRevenue?.toLocaleString() || 0}`,
                        '#0ea5e9',
                        `${stats?.totalItemsSold || 0} items sold`
                    )}
                    <View style={styles.row}>
                        <View style={{ flex: 1, marginRight: 8 }}>
                            {renderStatCard(
                                'Cash Sales',
                                `KSh ${stats?.paymentMethods?.cash?.toLocaleString() || 0}`,
                                '#10b981'
                            )}
                        </View>
                        <View style={{ flex: 1, marginLeft: 8 }}>
                            {renderStatCard(
                                'M-Pesa Sales',
                                `KSh ${stats?.paymentMethods?.mpesa?.toLocaleString() || 0}`,
                                '#8b5cf6'
                            )}
                        </View>
                    </View>
                </View>

                {/* Recent Sales */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Recent Transactions</Text>
                    {recentSales.length > 0 ? (
                        recentSales.map(item => (
                            <View key={item.id} style={{ marginBottom: 12 }}>
                                {renderSaleItem({ item })}
                            </View>
                        ))
                    ) : (
                        <Text style={styles.emptyText}>No sales recorded yet</Text>
                    )}
                </View>
            </ScrollView>

            <View style={styles.footer}>
                <TouchableOpacity
                    style={styles.recordButton}
                    onPress={() => navigation.navigate('Sales', { vehicleId })}
                >
                    <Text style={styles.recordButtonText}>Record New Sale</Text>
                </TouchableOpacity>
            </View>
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
    backButton: {
        fontSize: 16,
        color: '#0ea5e9',
        fontWeight: '600',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    content: {
        flex: 1,
        padding: 16,
    },
    statsGrid: {
        marginBottom: 24,
        gap: 12,
    },
    row: {
        flexDirection: 'row',
    },
    statCard: {
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 12,
        borderLeftWidth: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
    },
    statTitle: {
        fontSize: 12,
        color: '#64748b',
        fontWeight: '600',
        textTransform: 'uppercase',
        marginBottom: 4,
    },
    statValue: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 2,
    },
    statSubValue: {
        fontSize: 12,
        color: '#94a3b8',
    },
    section: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1e293b',
        marginBottom: 12,
    },
    saleItem: {
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    saleHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    saleId: {
        fontSize: 12,
        color: '#94a3b8',
        fontFamily: 'monospace',
    },
    saleDate: {
        fontSize: 12,
        color: '#64748b',
    },
    saleDetails: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    saleItemsCount: {
        fontSize: 14,
        color: '#64748b',
    },
    saleAmount: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    saleFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9',
    },
    paymentMethod: {
        fontSize: 10,
        fontWeight: 'bold',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 4,
        overflow: 'hidden',
    },
    cash: {
        backgroundColor: '#ecfdf5',
        color: '#059669',
    },
    mpesa: {
        backgroundColor: '#f5f3ff',
        color: '#7c3aed',
    },
    saleTime: {
        fontSize: 12,
        color: '#94a3b8',
    },
    emptyText: {
        textAlign: 'center',
        color: '#94a3b8',
        marginTop: 24,
    },
    footer: {
        padding: 16,
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
    },
    recordButton: {
        backgroundColor: '#0ea5e9',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    recordButtonText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#fff',
    },
});
