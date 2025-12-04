import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    TouchableOpacity,
    FlatList,
    Alert,
    ActivityIndicator,
    ScrollView,
    Modal,
} from 'react-native';
import { getCollectedItems, breakVehicleUnit, recordSale } from '../services/api';

export default function SalesScreen({ route, navigation }) {
    const { vehicleId } = route?.params || {};
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedItems, setSelectedItems] = useState([]);
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [submitting, setSubmitting] = useState(false);
    const [inventory, setInventory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [breakModalVisible, setBreakModalVisible] = useState(false);
    const [itemToBreak, setItemToBreak] = useState(null);
    const [breakQuantity, setBreakQuantity] = useState('1');
    const [breaking, setBreaking] = useState(false);

    useEffect(() => {
        loadCollectedItems();
    }, []);

    const loadCollectedItems = async () => {
        try {
            const response = await getCollectedItems(vehicleId);
            setInventory(response.data || []);
        } catch (error) {
            console.error('Error fetching collected items:', error);
            Alert.alert('Error', 'Failed to load inventory');
        } finally {
            setLoading(false);
        }
    };

    const filteredInventory = inventory.filter(item =>
        item.productName.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleQuickAdd = (item) => {
        const key = `${item.inventoryId}-${item.unit}`;
        const existing = selectedItems.find(i => `${i.inventoryId}-${i.unit}` === key);

        if (existing) {
            // Increment quantity if already in cart
            handleUpdateQuantity(key, existing.salesQuantity + 1);
        } else {
            // Add new item to cart
            setSelectedItems([...selectedItems, {
                ...item,
                salesQuantity: 1,
                maxQuantity: item.quantity,
                key: key
            }]);
        }
    };

    const handleUpdateQuantity = (itemKey, newQuantity) => {
        const item = selectedItems.find(i => i.key === itemKey);

        if (newQuantity < 1) {
            handleRemoveItem(itemKey);
            return;
        }

        if (newQuantity > item.maxQuantity) {
            Alert.alert('Insufficient Stock', `Only ${item.maxQuantity} units available`);
            return;
        }

        setSelectedItems(selectedItems.map(i =>
            i.key === itemKey ? { ...i, salesQuantity: newQuantity } : i
        ));
    };

    const handleRemoveItem = (itemKey) => {
        setSelectedItems(selectedItems.filter(item => item.key !== itemKey));
    };

    const calculateTotal = () => {
        return selectedItems.reduce((sum, item) => sum + (item.sellingPrice * item.salesQuantity), 0);
    };

    const handleBreakUnit = (item) => {
        setItemToBreak(item);
        setBreakQuantity('1');
        setBreakModalVisible(true);
    };

    const getTargetUnit = (item) => {
        // Get the next smaller unit from packaging structure
        if (!item.packagingStructure || item.packagingStructure.length === 0) {
            return null;
        }

        const currentLayerIndex = item.layerIndex;
        if (currentLayerIndex < item.packagingStructure.length - 1) {
            return item.packagingStructure[currentLayerIndex + 1].unit;
        }
        return null;
    };

    const getConversionRatio = (item) => {
        if (!item.packagingStructure || item.packagingStructure.length === 0) {
            return 1;
        }

        const currentLayerIndex = item.layerIndex;
        if (currentLayerIndex < item.packagingStructure.length - 1) {
            return item.packagingStructure[currentLayerIndex + 1].qty || 1;
        }
        return 1;
    };

    const confirmBreakUnit = async () => {
        if (!itemToBreak) return;

        const qty = parseInt(breakQuantity);
        if (isNaN(qty) || qty <= 0) {
            Alert.alert('Invalid Quantity', 'Please enter a valid quantity');
            return;
        }

        if (qty > itemToBreak.quantity) {
            Alert.alert('Insufficient Stock', `Only ${itemToBreak.quantity} ${itemToBreak.unit} available`);
            return;
        }

        const targetUnit = getTargetUnit(itemToBreak);
        if (!targetUnit) {
            Alert.alert('Error', 'Cannot break down this unit further');
            return;
        }

        setBreaking(true);
        try {
            const response = await breakVehicleUnit(
                vehicleId,
                itemToBreak.inventoryId,
                itemToBreak.unit,
                qty,
                targetUnit
            );

            Alert.alert('Success', response.data.message || `Broke ${qty} ${itemToBreak.unit} into smaller units`);
            setBreakModalVisible(false);
            setItemToBreak(null);
            loadCollectedItems(); // Reload inventory
        } catch (error) {
            console.error('Error breaking unit:', error);
            Alert.alert('Error', error.response?.data?.error || 'Failed to break unit');
        } finally {
            setBreaking(false);
        }
    };

    const handleSubmitSale = async () => {
        if (selectedItems.length === 0) {
            Alert.alert('Error', 'Please add at least one item');
            return;
        }

        setSubmitting(true);
        try {
            const saleData = {
                vehicleId,
                items: selectedItems.map(item => ({
                    inventoryId: item.inventoryId,
                    productName: item.productName,
                    unit: item.unit,
                    quantity: item.salesQuantity,
                    price: item.sellingPrice,
                    total: item.sellingPrice * item.salesQuantity
                })),
                paymentMethod,
                totalAmount: calculateTotal(),
                customerName: 'Walk-in',
                notes: ''
            };

            await recordSale(saleData);

            Alert.alert(
                'Success',
                'Sale recorded successfully!',
                [
                    {
                        text: 'OK',
                        onPress: () => {
                            setSelectedItems([]);
                            setPaymentMethod('cash');
                            navigation.goBack();
                        }
                    }
                ]
            );
        } catch (error) {
            console.error('Sale error:', error);
            Alert.alert('Error', error.response?.data?.error || 'Failed to record sale');
        } finally {
            setSubmitting(false);
        }
    };

    const renderInventoryItem = ({ item }) => {
        const inCart = selectedItems.find(i => `${i.inventoryId}-${i.unit}` === `${item.inventoryId}-${item.unit}`);

        // Check if item can be broken down (has packaging structure and not the last layer)
        const canBreak = item.packagingStructure &&
            item.packagingStructure.length > 0 &&
            item.layerIndex < item.packagingStructure.length - 1;

        return (
            <View style={styles.inventoryItem}>
                <View style={styles.inventoryItemInfo}>
                    <Text style={styles.inventoryItemName}>{item.productName}</Text>
                    <View style={styles.inventoryItemDetails}>
                        <Text style={styles.inventoryItemUnit}>{item.unit}</Text>
                        <Text style={styles.inventoryItemStock}>Stock: {item.quantity}</Text>
                    </View>
                    <Text style={styles.inventoryItemPrice}>KSh {item.sellingPrice?.toLocaleString() || 0}</Text>
                </View>
                <View style={styles.inventoryItemActions}>
                    {canBreak && (
                        <TouchableOpacity
                            style={styles.breakButton}
                            onPress={() => handleBreakUnit(item)}
                        >
                            <Text style={styles.breakButtonText}>Break</Text>
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity
                        style={[styles.addButton, inCart && styles.addButtonActive]}
                        onPress={() => handleQuickAdd(item)}
                    >
                        <Text style={styles.addButtonText}>+</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    const renderSelectedItem = ({ item }) => (
        <View style={styles.selectedItem}>
            <View style={styles.selectedItemInfo}>
                <Text style={styles.selectedItemName}>{item.productName}</Text>
                <Text style={styles.selectedItemUnit}>{item.unit}</Text>
                <Text style={styles.selectedItemPrice}>KSh {item.sellingPrice} × {item.salesQuantity}</Text>
            </View>
            <View style={styles.quantityControls}>
                <TouchableOpacity
                    style={styles.quantityButton}
                    onPress={() => handleUpdateQuantity(item.key, item.salesQuantity - 1)}
                >
                    <Text style={styles.quantityButtonText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.quantityText}>{item.salesQuantity}</Text>
                <TouchableOpacity
                    style={styles.quantityButton}
                    onPress={() => handleUpdateQuantity(item.key, item.salesQuantity + 1)}
                >
                    <Text style={styles.quantityButtonText}>+</Text>
                </TouchableOpacity>
            </View>
            <Text style={styles.selectedItemTotal}>
                KSh {(item.sellingPrice * item.salesQuantity).toLocaleString()}
            </Text>
        </View>
    );

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#0ea5e9" />
                <Text style={styles.loadingText}>Loading inventory...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={styles.backButton}>← Back</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Record Sale</Text>
                <View style={{ width: 60 }} />
            </View>

            <ScrollView style={styles.content}>
                {/* Search Filter */}
                <View style={styles.searchSection}>
                    <Text style={styles.sectionTitle}>Available Inventory</Text>
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Filter items..."
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                </View>

                {/* Inventory List */}
                <View style={styles.inventorySection}>
                    {filteredInventory.length > 0 ? (
                        <FlatList
                            data={filteredInventory}
                            keyExtractor={(item, index) => `${item.inventoryId}-${item.unit}-${index}`}
                            renderItem={renderInventoryItem}
                            scrollEnabled={false}
                        />
                    ) : (
                        <View style={styles.emptyInventory}>
                            <Text style={styles.emptyText}>
                                {searchQuery ? 'No items match your search' : 'No inventory available'}
                            </Text>
                        </View>
                    )}
                </View>

                {/* Cart */}
                {selectedItems.length > 0 && (
                    <View style={styles.selectedSection}>
                        <Text style={styles.sectionTitle}>Cart ({selectedItems.length})</Text>
                        <FlatList
                            data={selectedItems}
                            keyExtractor={(item) => item.key}
                            renderItem={renderSelectedItem}
                            scrollEnabled={false}
                        />
                    </View>
                )}

                {/* Payment Method */}
                {selectedItems.length > 0 && (
                    <View style={styles.paymentSection}>
                        <Text style={styles.sectionTitle}>Payment Method</Text>
                        <View style={styles.paymentButtons}>
                            <TouchableOpacity
                                style={[
                                    styles.paymentButton,
                                    paymentMethod === 'cash' && styles.paymentButtonActive
                                ]}
                                onPress={() => setPaymentMethod('cash')}
                            >
                                <Text style={[
                                    styles.paymentButtonText,
                                    paymentMethod === 'cash' && styles.paymentButtonTextActive
                                ]}>
                                    Cash
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.paymentButton,
                                    paymentMethod === 'mpesa' && styles.paymentButtonActive
                                ]}
                                onPress={() => setPaymentMethod('mpesa')}
                            >
                                <Text style={[
                                    styles.paymentButtonText,
                                    paymentMethod === 'mpesa' && styles.paymentButtonTextActive
                                ]}>
                                    M-Pesa
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.paymentButton,
                                    paymentMethod === 'debt' && styles.paymentButtonActive
                                ]}
                                onPress={() => setPaymentMethod('debt')}
                            >
                                <Text style={[
                                    styles.paymentButtonText,
                                    paymentMethod === 'debt' && styles.paymentButtonTextActive
                                ]}>
                                    Debt
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            </ScrollView>

            {/* Footer */}
            {selectedItems.length > 0 && (
                <View style={styles.footer}>
                    <View style={styles.totalContainer}>
                        <Text style={styles.totalLabel}>Total</Text>
                        <Text style={styles.totalValue}>KSh {calculateTotal().toLocaleString()}</Text>
                    </View>
                    <TouchableOpacity
                        style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                        onPress={handleSubmitSale}
                        disabled={submitting}
                    >
                        {submitting ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={styles.submitButtonText}>Record Sale</Text>
                        )}
                    </TouchableOpacity>
                </View>
            )}

            {/* Break Unit Modal */}
            <Modal
                visible={breakModalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setBreakModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Break Unit</Text>
                        {itemToBreak && (
                            <>
                                <Text style={styles.modalItemName}>{itemToBreak.productName}</Text>
                                <Text style={styles.modalItemDetails}>
                                    Available: {itemToBreak.quantity} {itemToBreak.unit}
                                </Text>

                                {getTargetUnit(itemToBreak) && (
                                    <View style={styles.modalConversionInfo}>
                                        <Text style={styles.modalConversionText}>
                                            1 {itemToBreak.unit} = {getConversionRatio(itemToBreak)} {getTargetUnit(itemToBreak)}
                                        </Text>
                                    </View>
                                )}

                                <Text style={styles.modalLabel}>Quantity to Break</Text>
                                <TextInput
                                    style={styles.modalInput}
                                    value={breakQuantity}
                                    onChangeText={setBreakQuantity}
                                    keyboardType="numeric"
                                    placeholder="Enter quantity"
                                />

                                {getTargetUnit(itemToBreak) && parseInt(breakQuantity) > 0 && (
                                    <Text style={styles.modalPreview}>
                                        Will create: {parseInt(breakQuantity) * getConversionRatio(itemToBreak)} {getTargetUnit(itemToBreak)}
                                    </Text>
                                )}

                                <View style={styles.modalButtons}>
                                    <TouchableOpacity
                                        style={[styles.modalButton, styles.modalButtonCancel]}
                                        onPress={() => setBreakModalVisible(false)}
                                        disabled={breaking}
                                    >
                                        <Text style={styles.modalButtonTextCancel}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.modalButton, styles.modalButtonConfirm]}
                                        onPress={confirmBreakUnit}
                                        disabled={breaking}
                                    >
                                        {breaking ? (
                                            <ActivityIndicator color="#fff" size="small" />
                                        ) : (
                                            <Text style={styles.modalButtonTextConfirm}>Break</Text>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            </>
                        )}
                    </View>
                </View>
            </Modal>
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
    },
    searchSection: {
        padding: 16,
        backgroundColor: '#fff',
        marginBottom: 8,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#1e293b',
        marginBottom: 12,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    searchInput: {
        backgroundColor: '#f8f9fa',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        padding: 12,
        fontSize: 16,
    },
    inventorySection: {
        backgroundColor: '#fff',
        marginBottom: 8,
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    inventoryItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    inventoryItemInfo: {
        flex: 1,
    },
    inventoryItemName: {
        fontSize: 15,
        fontWeight: '600',
        color: '#1e293b',
        marginBottom: 4,
    },
    inventoryItemDetails: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 4,
    },
    inventoryItemUnit: {
        fontSize: 12,
        color: '#64748b',
        backgroundColor: '#f1f5f9',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 4,
    },
    inventoryItemStock: {
        fontSize: 12,
        color: '#64748b',
    },
    inventoryItemPrice: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#0ea5e9',
    },
    inventoryItemActions: {
        flexDirection: 'row',
        gap: 8,
    },
    breakButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        backgroundColor: '#f1f5f9',
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    breakButtonText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#64748b',
    },
    addButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#0ea5e9',
        justifyContent: 'center',
        alignItems: 'center',
    },
    addButtonActive: {
        backgroundColor: '#10b981',
    },
    addButtonText: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#fff',
    },
    emptyInventory: {
        padding: 32,
        alignItems: 'center',
    },
    emptyText: {
        textAlign: 'center',
        color: '#94a3b8',
        fontSize: 14,
    },
    selectedSection: {
        padding: 16,
        backgroundColor: '#fff',
        marginBottom: 8,
    },
    selectedItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        backgroundColor: '#f8f9fa',
        borderRadius: 12,
        marginBottom: 8,
    },
    selectedItemInfo: {
        flex: 1,
    },
    selectedItemName: {
        fontSize: 14,
        fontWeight: '600',
        color: '#1e293b',
    },
    selectedItemUnit: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 2,
    },
    selectedItemPrice: {
        fontSize: 12,
        color: '#64748b',
        marginTop: 2,
    },
    quantityControls: {
        flexDirection: 'row',
        alignItems: 'center',
        marginRight: 12,
    },
    quantityButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#e2e8f0',
        justifyContent: 'center',
        alignItems: 'center',
    },
    quantityButtonText: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#64748b',
    },
    quantityText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1e293b',
        marginHorizontal: 12,
        minWidth: 30,
        textAlign: 'center',
    },
    selectedItemTotal: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1e293b',
        minWidth: 80,
        textAlign: 'right',
    },
    paymentSection: {
        padding: 16,
        backgroundColor: '#fff',
        marginBottom: 8,
    },
    paymentButtons: {
        flexDirection: 'row',
        gap: 12,
    },
    paymentButton: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: '#f8f9fa',
        borderWidth: 2,
        borderColor: '#e2e8f0',
        alignItems: 'center',
    },
    paymentButtonActive: {
        backgroundColor: '#0ea5e9',
        borderColor: '#0ea5e9',
    },
    paymentButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#64748b',
    },
    paymentButtonTextActive: {
        color: '#fff',
    },
    footer: {
        padding: 16,
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
    },
    totalContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    totalLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: '#64748b',
    },
    totalValue: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    submitButton: {
        backgroundColor: '#0ea5e9',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    submitButtonDisabled: {
        opacity: 0.6,
    },
    submitButtonText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#fff',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 24,
        width: '85%',
        maxWidth: 400,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1e293b',
        marginBottom: 16,
        textAlign: 'center',
    },
    modalItemName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1e293b',
        marginBottom: 4,
    },
    modalItemDetails: {
        fontSize: 14,
        color: '#64748b',
        marginBottom: 20,
    },
    modalLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#1e293b',
        marginBottom: 8,
    },
    modalInput: {
        backgroundColor: '#f8f9fa',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        padding: 12,
        fontSize: 16,
        marginBottom: 20,
    },
    modalConversionInfo: {
        backgroundColor: '#eff6ff',
        padding: 12,
        borderRadius: 8,
        marginBottom: 16,
    },
    modalConversionText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#1e40af',
        textAlign: 'center',
    },
    modalPreview: {
        fontSize: 14,
        color: '#10b981',
        fontWeight: '600',
        marginBottom: 16,
        textAlign: 'center',
    },
    modalButtons: {
        flexDirection: 'row',
        gap: 12,
    },
    modalButton: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 12,
        alignItems: 'center',
    },
    modalButtonCancel: {
        backgroundColor: '#f1f5f9',
    },
    modalButtonConfirm: {
        backgroundColor: '#0ea5e9',
    },
    modalButtonTextCancel: {
        fontSize: 16,
        fontWeight: '600',
        color: '#64748b',
    },
    modalButtonTextConfirm: {
        fontSize: 16,
        fontWeight: '600',
        color: '#fff',
    },
});
